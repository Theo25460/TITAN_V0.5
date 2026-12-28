/* TITAN — bounded local GPX analysis. A file is an import, never proof of real effort.
   No network, no XML entity expansion, no inferred timestamps or corrected altitude. */
/** @typedef {{lat:number, lon:number, ele:number|null, time:number|null, segment:number, hr?:number|null, cad?:number|null, power?:number|null}} GpxPoint */
/** @typedef {{distance:number, seconds:number}} TimedEdge */
(function (root) {
  "use strict";
  const R = 6371008.8, MAX_POINTS = 100000, MAX_SEGMENTS = 160;
  /* A phone reads 15 MB. The website parses outside the page and takes 40 MB: twelve hours at one point a second is 17 MB (WEB_MAX_CHARS). */
  const MAX_CHARS = 15 * 1024 * 1024, WEB_MAX_CHARS = 40 * 1024 * 1024;
  /* A silence of 5 minutes or more is never moving time. The rule of the recorder (js/core/gps-engine.js) says what it is: ending where it
     began, within the widest stop radius, it is a pause; further away, the file missed a real displacement and only that stretch is unknown. */
  const LONG_GAP_S = 300, STOP_RADIUS_M = 25;
  const NS = "(?:[A-Za-z_][\\w.-]*:)?";
  /** @param {number} d */
  const rad = d => d * Math.PI / 180;
  /** @param {{lat:number,lon:number}} a @param {{lat:number,lon:number}} b */
  function haversine(a, b) {
    const h = Math.sin(rad(b.lat-a.lat)/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
    return 2*R*Math.asin(Math.min(1,Math.sqrt(h)));
  }
  /** @param {number} value @param {number} [places] */
  const round = (value, places=2) => Number(value.toFixed(places));
  /** @param {string|undefined} value */
  function timestamp(value) {
    if(!value)return NaN;
    const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/i.exec(value);
    if(!m)return NaN;
    const year=Number(m[1]),month=Number(m[2]),day=Number(m[3]);
    const days=[31,year%4===0&&(year%100!==0||year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
    if(month<1||month>12||day<1||day>(days[month-1]||0)||Number(m[4])>23||Number(m[5])>59||Number(m[6])>59)return NaN;
    // The GPX standard writes every time in UTC: a time without its zone is read that way, never in the zone of the device.
    return Date.parse(m[7]?value:value+'Z');
  }

  /** What an opening tag says after its name, without the bar of an empty element. @param {string} token @param {string} name */
  function attributesOf(token,name) {
    const text=token.slice(1+name.length,-1), end=text.trimEnd();
    return end.endsWith('/')?end.slice(0,-1):text;
  }

  /** Validate nesting of supported XML without evaluating entities or embedding source markup.
      GPX with constructs we cannot interpret safely is rejected, not silently repaired. The same check reads a TCX, under its own root.
      @param {string} xml @param {string} [rootTag] */
  function validXml(xml,rootTag='gpx') {
    /** @type {string[]} */ const stack=[];
    let roots=0;
    let offset=0;
    for(const match of xml.matchAll(/<[^<>]*>/g)) {
      const token=match[0], between=xml.slice(offset,match.index);
      // Text between tags: a raw ">" is legal XML ("Sortie > 10 km" in a name); "<" and a stray "]]>" are not.
      if(between.includes('<')||between.includes(']]>')||(!stack.length&&between.trim()))return false;
      offset=match.index+token.length;
      if (/^<\?xml\s[\s\S]*\?>$/.test(token)) continue;
      const m=/^<(\/)?([A-Za-z_][\w.:-]*)(?:\s[^<>]*|\/)?>$/.exec(token);
      if(!m || !m[2])return false;
      if(m[1]) {if(token.slice(2,-1).trim()!==m[2]||stack.pop()!==m[2])return false;}
      else {
        const attributes=attributesOf(token,m[2]), end=attributes.trimEnd().length;
        const attr=/\s+([A-Za-z_][\w.:-]*)\s*=\s*("[^"<>]*"|'[^'<>]*')/y;
        const names=new Set();let pos=0;
        while(pos<end) {
          attr.lastIndex=pos;const value=attr.exec(attributes);
          if(!value||names.has(value[1]))return false;
          names.add(value[1]);pos=attr.lastIndex;
        }
        if(!stack.length) {roots++;if(m[2].split(':').pop()!==rootTag)return false;}
        if(!token.endsWith('/>'))stack.push(m[2]);
      }
    }
    return roots===1 && stack.length===0 && !xml.slice(offset).trim();
  }

  /** The file without its comments and raw texts, read once from start to end: the first one opened hides whatever it contains. One that
      is never closed makes the file unreadable: nothing is left of it, and validXml refuses it. @param {string} source */
  function withoutAsides(source) {
    /** @type {string[]} */ const kept=[];
    let from=0, comment=source.indexOf('<!--'), raw=source.indexOf('<![CDATA[');
    while(comment>=0||raw>=0) {
      const isComment=raw<0||(comment>=0&&comment<raw), start=isComment?comment:raw;
      const end=isComment?source.indexOf('-->',start+4):source.indexOf(']]>',start+9);
      if(end<0)return '';
      kept.push(source.slice(from,start));
      from=end+3;
      if(comment>=0&&comment<from)comment=source.indexOf('<!--',from);
      if(raw>=0&&raw<from)raw=source.indexOf('<![CDATA[',from);
    }
    return kept.join('')+source.slice(from);
  }

  /** Read only direct GPX children. Vendor-extension descendants never become GPX data.
      @param {string} body @param {string} prefix @param {string[]} names */
  function directElements(body,prefix,names) {
    let depth=0,start=-1,attributes='';
    /** @type {{name:string,attributes:string,body:string}[]} */ const result=[];
    for(const match of body.matchAll(/<(\/)?([A-Za-z_][\w.:-]*)(?:\s[^<>]*|\/)?>/g)) {
      const closing=!!match[1],tag=match[2],selfClosing=match[0].endsWith('/>');
      if(!tag)continue;
      const wanted=names.some(name=>tag===prefix+name);
      if(closing) {
        depth--;
        if(depth===0&&start>=0&&wanted) {
          result.push({name:tag,attributes,body:body.slice(start,match.index)});start=-1;
        }
      } else {
        if(depth===0&&wanted) {
          attributes=attributesOf(match[0],tag);
          if(selfClosing)result.push({name:tag,attributes,body:''});
          else start=match.index+match[0].length;
        }
        if(!selfClosing)depth++;
      }
    }
    return result;
  }
  /** @param {string} body @param {string} prefix @param {string} name */
  function directValue(body,prefix,name) {
    const elements=directElements(body,prefix,[name]);
    return elements.length===1&&!elements[0]?.body.includes('<')?elements[0]?.body.trim():undefined;
  }

  /** What the sensors say at one point. Every brand puts them in <extensions>, each under its own prefix (Garmin TrackPointExtension and
      PowerExtension, Cluetrust, Strava's bare tags): only the name of the tag counts, and nothing else is read there.
      @param {string} body */
  function sensorsOf(body) {
    /** @param {string} names @param {number} min @param {number} max */
    const value=(names,min,max)=>{
      const m=new RegExp(`<(?:[A-Za-z_][\\w.-]*:)?(?:${names})>\\s*(\\d{1,4}(?:\\.\\d+)?)\\s*<`,'i').exec(body), n=m?Number(m[1]):NaN;
      return n>=min&&n<=max?n:null;
    };
    return {hr:value('hr|heartrate|heart_rate',25,250),cad:value('cad|cadence|runcadence',0,254),power:value('power|powerinwatts|watts',0,3000)};
  }

  /** @param {unknown} input @param {{maxChars?:number}} [options] */
  function read(input,{maxChars=MAX_CHARS}={}) {
    const source=typeof input==='string'?input:'';
    /** @type {GpxPoint[]} */ const out=[];
    const bad=(error="Ce fichier GPX est incomplet ou non pris en charge.")=>({ok:false,error,points:out,invalidPoints:0,invalidTimes:0,recording:false});
    if(source.length>maxChars)return bad(`Le GPX doit faire moins de ${Math.round(maxChars/1048576)} Mo.`);
    if(/<!\s*(DOCTYPE|ENTITY)\b/i.test(source))return bad("Les déclarations d’entités XML ne sont pas acceptées.");
    const xml=withoutAsides(source);
    if(!validXml(xml))return bad();
    const rootTag=new RegExp(`<(${NS}gpx)\\b[^>]*>`).exec(xml);
    const rootName=rootTag?.[1]||'gpx';
    const prefix=rootName.includes(':')?rootName.slice(0,rootName.indexOf(':')+1):'';
    const rootBody=rootTag&&!rootTag[0].endsWith('/>')?xml.slice(rootTag.index+rootTag[0].length,xml.lastIndexOf('</'+rootName)):'';
    const tracks=directElements(rootBody,prefix,['trk']).flatMap(t=>directElements(t.body,prefix,['trkseg']).map(s=>s.body));
    const segments=tracks.length?tracks:directElements(rootBody,prefix,['rte']).map(s=>s.body);
    const tag=tracks.length?'trkpt':'rtept';
    if(segments.length>MAX_SEGMENTS)return bad("Le GPX contient trop de fragments (160 maximum).");
    let invalidPoints=0,invalidTimes=0;
    for(let segment=0;segment<segments.length;segment++) {
      for(const element of directElements(segments[segment]||'',prefix,[tag])) {
        if(out.length+invalidPoints>=MAX_POINTS)return bad("Le GPX contient trop de points (100 000 maximum).");
        const attrs=element.attributes, body=element.body;
        const lat=Number(/(?:^|\s)lat\s*=\s*["']([-\d.eE+]+)["']/.exec(attrs)?.[1]);
        const lon=Number(/(?:^|\s)lon\s*=\s*["']([-\d.eE+]+)["']/.exec(attrs)?.[1]);
        if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){invalidPoints++;continue;}
        const altitude=directValue(body,prefix,'ele');
        const date=directValue(body,prefix,'time');
        const ele=altitude===undefined||altitude===''?NaN:Number(altitude);
        const time=timestamp(date);
        if(date&&!Number.isFinite(time))invalidTimes++;
        const extensions=body.includes('xtensions')?directElements(body,prefix,['extensions'])[0]?.body:'';
        out.push({lat,lon,ele:Number.isFinite(ele)&&ele>=-500&&ele<=10000?ele:null,time:Number.isFinite(time)?time:null,segment,...(extensions?sensorsOf(extensions):{})});
      }
    }
    return {ok:true,error:'',points:out,invalidPoints,invalidTimes,recording:tracks.length>0};
  }
  /** @param {unknown} text */
  function points(text) {return read(text).points;}

  /** @param {number} count @param {number} total */
  const fewerThanOneInAHundred=(count,total)=>count*100<total;

  /** The points kept when the clock of the file is wrong on fewer than one point in a hundred: no time, a time already used elsewhere, or
      a time out of order. Beyond that the file is returned as it is and its duration stays unknown: nothing is repaired by guessing.
      @param {GpxPoint[]} points @returns {{points:GpxPoint[],faulty:number}} */
  function repairClock(points) {
    const timed=points.filter(p=>p.time!==null), whole={points,faulty:0};
    if(!timed.length||!fewerThanOneInAHundred(points.length-timed.length,points.length))return whole;
    const ordered=timed.every((p,i)=>i===0||Number(p.time)>=Number(timed[i-1]?.time))?timed:longestOrdered(timed);
    /** @type {GpxPoint[]} */ const kept=[];
    for(const p of ordered) {
      const previous=kept.at(-1);
      if(previous&&previous.segment===p.segment&&previous.time===p.time&&haversine(previous,p)>0.01)continue;
      kept.push(p);
    }
    const faulty=points.length-kept.length;
    return faulty&&fewerThanOneInAHundred(faulty,points.length)?{points:kept,faulty}:whole;
  }

  /** The longest run of points whose times never go back: what is left once the fewest wrong times are removed.
      @param {GpxPoint[]} points */
  function longestOrdered(points) {
    /** @type {number[]} */ const tails=[];
    const before=new Int32Array(points.length).fill(-1);
    points.forEach((p,i)=>{
      let low=0,high=tails.length;
      while(low<high){const middle=(low+high)>>1;if(Number(points[tails[middle]??0]?.time)<=Number(p.time))low=middle+1;else high=middle;}
      if(low>0)before[i]=tails[low-1]??-1;
      tails[low]=i;
    });
    /** @type {GpxPoint[]} */ const out=[];
    for(let i=tails.at(-1)??-1;i>=0;i=before[i]??-1) {const p=points[i];if(p)out.push(p);}
    return out.reverse();
  }

  /** One missing altitude takes the middle of its two neighbours (or the only one it has, at an end). Two in a row are a real hole:
      they stay missing, and the climb stays unknown. @param {GpxPoint[]} points */
  function fillAltitudes(points) {
    const missing=points.filter(p=>p.ele===null).length;
    if(!missing||!fewerThanOneInAHundred(missing,points.length))return {points,filled:0};
    let filled=0;
    const out=points.map((p,i)=>{
      if(p.ele!==null)return p;
      const sides=[points[i-1],points[i+1]].filter(q=>q&&q.segment===p.segment);
      if(!sides.length||sides.some(q=>q?.ele===null))return p;
      filled++;
      return {...p,ele:sides.reduce((sum,q)=>sum+Number(q?.ele),0)/sides.length};
    });
    return {points:out,filled};
  }

  /** Average and maximum of each sensor. Each value weighs the time it lasted, a watch does not write one point a second all along; a
      sensor heard less than half of the time gives no average. A cadence of zero is a rest or a descent, not a slow cadence.
      @param {GpxPoint[]} points */
  function sensors(points) {
    /** @param {'hr'|'cad'|'power'} key @param {boolean} [skipZero] */
    const one=(key,skipZero=false)=>{
      let whole=0,heard=0,weight=0,sum=0,max=-1;
      /** @param {number} a @param {number} seconds */
      const add=(a,seconds)=>{heard+=seconds;if(!skipZero||a>0){weight+=seconds;sum+=a*seconds;}};
      points.forEach((p,i)=>{
        const value=p[key]??null, previous=points[i-1];
        if(value!==null)max=Math.max(max,value);
        if(!previous||previous.segment!==p.segment)return;
        const seconds=secondsBetween(previous,p)??1, before=previous[key]??null;
        if(!(seconds>0)||seconds>=LONG_GAP_S)return;
        whole+=seconds;
        if(value!==null&&before!==null){add(before,seconds/2);add(value,seconds/2);}
      });
      return max>0&&weight>0&&heard*2>=whole?{avg:Math.round(sum/weight),max:Math.round(max)}:null;
    };
    return {hr:one('hr'),cadence:one('cad',true),power:one('power')};
  }

  /** Select evenly spaced samples while retaining both endpoints.
      @template T @param {T[]} values @param {number} limit @returns {T[]} */
  function sample(values,limit) {
    if(values.length<=limit)return values.slice();
    return Array.from({length:limit},(_,i)=>values[Math.round(i*(values.length-1)/(limit-1))]).filter(/** @returns {v is T} */ v=>v!==undefined);
  }

  /** @param {TimedEdge[]} edges */
  function splitKilometres(edges) {
    /** @type {{index:number,distanceKm:number,durationSeconds:number}[]} */ const splits=[];
    let distance=0, seconds=0, index=1;
    for(const edge of edges) {
      let left=edge.distance, time=edge.seconds;
      // A stationary interval belongs to the current split; segment gaps never enter this list.
      if(left===0){seconds+=time;continue;}
      while(left>0.000001 && splits.length<1000) {
        const take=Math.min(1000-distance,left), dt=time*take/left;
        distance+=take;seconds+=dt;left-=take;time-=dt;
        if(distance>=999.999999){splits.push({index:index++,distanceKm:1,durationSeconds:round(seconds,1)});distance=0;seconds=0;}
      }
    }
    if(distance>0.01 && splits.length<1000)splits.push({index,distanceKm:round(distance/1000,3),durationSeconds:round(seconds,1)});
    return splits;
  }

  /** Analyse only cleaned points; no coordinates or timestamps enter persisted summaries.
      @param {GpxPoint[]} points @param {boolean} complete */
  function terrain(points, complete) {
    /** @typedef {{p:GpxPoint,distance:number,altRun:number,timeRun:number}} SamplePoint */
    /** @type {Map<number,SamplePoint[]>} */ const groups=new Map();
    const pauses=complete?{count:0,totalSeconds:0,unobservedSeconds:0,items:/** @type {{distanceKm:number,seconds:number}[]} */([])}:null;
    let distance=0,altRun=0,timeRun=0,pauseSeconds=0,pauseDistance=0,previousAltitudeJump=false;
    /** @type {GpxPoint|null} */ let previous=null;
    const finishPause=()=>{
      if(pauses&&pauseSeconds>=20) {
        pauses.count++;pauses.totalSeconds+=pauseSeconds;
        if(pauses.items.length<50)pauses.items.push({distanceKm:round(pauseDistance/1000,3),seconds:round(pauseSeconds,1)});
      }
      pauseSeconds=0;
    };
    for(const p of points) {
      const same=previous?.segment===p.segment;
      const d=previous&&same?haversine(previous,p):0;
      const dt=previous&&previous.time!==null&&p.time!==null?(p.time-previous.time)/1000:null;
      const gap=!same||(dt!==null&&dt>=LONG_GAP_S&&d>STOP_RADIUS_M);
      const altitudeJump=!!(same&&d<1&&p.ele!==null&&previous?.ele!==undefined&&previous.ele!==null&&Math.abs(p.ele-previous.ele)>=3);
      // Isolate both edges around an altitude spike, so its recovery is not a climb.
      if(!same||p.ele===null||previous?.ele===null||altitudeJump||previousAltitudeJump)altRun++;
      previousAltitudeJump=altitudeJump;
      if(gap||dt===null||dt<=0||dt>=LONG_GAP_S)timeRun++;
      if(pauses&&previous) {
        if(gap) {finishPause();if(dt!==null&&dt>0)pauses.unobservedSeconds+=dt;}
        else if(dt!==null&&dt>0&&d/dt<0.4) {if(pauseSeconds===0)pauseDistance=distance;pauseSeconds+=dt;}
        else if(!(dt===0&&d<=0.01))finishPause();
      }
      distance+=d;
      if(!groups.has(p.segment))groups.set(p.segment,[]);
      groups.get(p.segment)?.push({p,distance,altRun,timeRun});
      previous=p;
    }
    finishPause();
    if(pauses) {pauses.totalSeconds=round(pauses.totalSeconds,1);pauses.unobservedSeconds=round(pauses.unobservedSeconds,1);}
    /** @type {{startKm:number,endKm:number,distanceKm:number,gainMeters:number,averageGradePercent:number}|null} */ let primaryClimb=null;
    /** @type {{distance:number,altitude:number}|null} */ let start=null;
    /** @type {{distance:number,altitude:number}|null} */ let peak=null;
    let climbRun=-1;
    const finishClimb=()=>{
      if(!start||!peak)return;
      const gain=peak.altitude-start.altitude, length=peak.distance-start.distance;
      if(gain>=20&&length>=100&&gain/length<=1&&(!primaryClimb||gain>primaryClimb.gainMeters))
        primaryClimb={startKm:round(start.distance/1000,3),endKm:round(peak.distance/1000,3),distanceKm:round(length/1000,3),gainMeters:round(gain,1),averageGradePercent:round(gain/length*100,1)};
    };
    for(const group of groups.values())for(const entry of group) {
      const altitude=entry.p.ele;
      if(altitude===null) {finishClimb();start=null;peak=null;climbRun=-1;continue;}
      if(entry.altRun!==climbRun||!start||!peak) {finishClimb();start=peak={distance:entry.distance,altitude};climbRun=entry.altRun;continue;}
      if(altitude>peak.altitude)peak={distance:entry.distance,altitude};
      if(peak.altitude-altitude>=10) {finishClimb();start=peak={distance:entry.distance,altitude};}
      else if(altitude<start.altitude)start=peak={distance:entry.distance,altitude};
    }
    finishClimb();
    /** @type {number[][][]} */ const previewSegments=[];
    /** @type {{speedKmh:number|null,gradePercent:number|null}[][]} */ const previewMetrics=[];
    const perSegment=Math.max(2,Math.floor(320/groups.size));
    for(const group of groups.values()) {
      const selected=sample(group,perSegment);
      previewSegments.push(selected.map(e=>[e.p.lat,e.p.lon]));
      previewMetrics.push(selected.map((entry,i)=>{
        const before=selected[i-1];
        if(!before)return {speedKmh:null,gradePercent:null};
        const d=entry.distance-before.distance;
        const dt=entry.p.time!==null&&before.p.time!==null?(entry.p.time-before.p.time)/1000:null;
        const speedKmh=complete&&entry.timeRun===before.timeRun&&dt!==null&&dt>0?round(d/dt*3.6,1):null;
        const grade=entry.altRun===before.altRun&&d>=20&&entry.p.ele!==null&&before.p.ele!==null?(entry.p.ele-before.p.ele)/d*100:null;
        return {speedKmh,gradePercent:grade!==null&&Math.abs(grade)<=100?round(grade,1):null};
      }));
    }
    return {terrainVersion:'gpx-terrain-v1',previewSegments,previewMetrics,primaryClimb,pauses};
  }

  /** @param {GpxPoint} a @param {GpxPoint} b */
  const secondsBetween=(a,b)=>a.time!==null&&b.time!==null?(b.time-a.time)/1000:null;

  /** @param {GpxPoint} a @param {GpxPoint} b */
  const impossible=(a,b)=>{const dt=secondsBetween(a,b);return a.segment===b.segment&&dt!==null&&dt>0&&haversine(a,b)/dt>60;};

  /** The points in order, without those an impossible speed gives away. When the very first points are the wrong ones (no fix yet, 0,0 or
      a few kilometres away), they are left out instead of judging all the others from them.
      @param {GpxPoint[]} points */
  function tidy(points) {
    let best=tidyFrom(points,0);
    for(let i=1;fewerThanOneInAHundred(i,points.length)&&best.ignored>i;i++) {
      const a=points[i-1],b=points[i];
      if(!a||!b||!impossible(a,b))continue;
      const from=tidyFrom(points,i);
      if(from.ignored<best.ignored)best=from;
    }
    return best;
  }
  /** @param {GpxPoint[]} points @param {number} start */
  function tidyFrom(points,start) {
    /** @type {GpxPoint[]} */ const clean=[];
    let ignored=start,invalidTime=false;
    for(let i=start;i<points.length;i++) {
      const p=points[i];
      if(!p)continue;
      const previous=clean.at(-1);
      if(previous) {
        const d=previous.segment===p.segment?haversine(previous,p):0, dt=secondsBetween(previous,p);
        if(impossible(previous,p)){ignored++;continue;}
        if(dt!==null&&(dt<0||(dt===0&&d>0.01)))invalidTime=true;
      }
      clean.push(p);
    }
    return {clean,ignored,invalidTime};
  }

  /** The long silences of a timed track, and the same points with each missed displacement read as the end of a fragment: no distance,
      time, climb or line across it. Kept whole (`known` false) when the silences hide more than the track shows: a few remote points
      are not a measured outing. @param {GpxPoint[]} points @param {number} fragments */
  function silences(points,fragments) {
    let count=0,seconds=0,missedCount=0,missed=0,shown=0,run=0;
    const cut=points.map((p,i)=>{
      const previous=points[i-1];
      if(previous) {
        const same=previous.segment===p.segment, d=same?haversine(previous,p):0, dt=secondsBetween(previous,p)??0;
        if(!same)run++;
        else if(dt>=LONG_GAP_S) {count++;seconds+=dt;if(d>STOP_RADIUS_M){missedCount++;missed+=d;run++;}}
        else shown+=d;
      }
      return {...p,segment:run};
    });
    const known=missed<=shown&&fragments+missedCount<=MAX_SEGMENTS;
    return {points:known&&missedCount?cut:points, known:known||!missedCount,
      longGaps:count?{count,seconds:round(seconds,1),missedCount,missedKm:round(missed/1000)}:null};
  }

  /** @param {unknown} text @param {{maxChars?:number,keep?:boolean}} [options] */
  function analyse(text,options) {return analysePoints(read(text,options),options);}

  /** The same analysis for any file that gives points: a GPX read above, a TCX or a FIT (js/core/activity-file.js).
      `keep`: also returns the points it measured (`track`), for the caller that keeps the trace (js/core/trace.js). Never by default.
      @param {{ok:boolean,error:string,points:GpxPoint[],invalidPoints:number,invalidTimes:number,recording:boolean}} parsed @param {{keep?:boolean}} [options] */
  function analysePoints(parsed,{keep=false}={}) {
    const pts=parsed.points;
    if(!parsed.ok)return {ok:false,error:parsed.error,points:pts.length};
    if(pts.length<2)return {ok:false,error:"Ce fichier ne contient pas de trace exploitable.",points:pts.length};
    const clock=parsed.recording?repairClock(pts):{points:pts,faulty:0};
    const {clean:sound,ignored:wrong,invalidTime:disordered}=tidy(clock.points);
    const {points:valid,filled:filledAltitudes}=fillAltitudes(sound);
    const ignored=(parsed.invalidPoints||0)+clock.faulty+wrong, invalidTime=disordered||(parsed.invalidTimes>0&&!clock.faulty);
    const times=valid.filter(p=>p.time!==null), complete=parsed.recording&&times.length===valid.length&&!invalidTime;
    const segmentCount=new Set(valid.map(p=>p.segment)).size;
    const {points:clean,known:movingAvailable,longGaps}=complete?silences(valid,segmentCount):{points:valid,known:true,longGaps:null};
    /** @type {{distanceKm:number,altitude:number|null,segment:number}[]} */ const rawProfile=[];
    /** @type {TimedEdge[]} */ const edges=[];
    let dist=0,moving=0,ascent=0,descent=0,altitudeComplete=true,profileRun=0;
    /** @type {GpxPoint|null} */ let previous=null;
    /** @type {number|null} */ let refEle=null;
    for(const p of clean) {
      if(!previous || previous.segment!==p.segment) {
        profileRun++;
        previous=p;refEle=p.ele;altitudeComplete=altitudeComplete&&p.ele!==null;
        rawProfile.push({distanceKm:dist/1000,altitude:p.ele,segment:profileRun});continue;
      }
      const d=haversine(previous,p);
      const dt=secondsBetween(previous,p);
      dist+=d;
      // A long pause is not part of the kilometre it falls in.
      if(dt!==null&&dt>0){edges.push({distance:d,seconds:dt>=LONG_GAP_S&&d<=STOP_RADIUS_M?0:dt});if(dt<LONG_GAP_S&&d/dt>=0.4)moving+=dt;}
      else if(d>0)edges.push({distance:d,seconds:0});
      if(p.ele===null || previous.ele===null){profileRun++;altitudeComplete=false;refEle=p.ele;}
      else if(refEle!==null){const diff=p.ele-refEle;if(diff>=3){ascent+=diff;refEle=p.ele;}else if(diff<=-3){descent-=diff;refEle=p.ele;}}
      rawProfile.push({distanceKm:dist/1000,altitude:p.ele,segment:profileRun});previous=p;
    }
    const first=clean[0]?.time??null,last=clean.at(-1)?.time??null;
    const elapsed=complete&&first!==null&&last!==null?(last-first)/60000:null;
    const kind=!parsed.recording?'route':complete?'recorded':invalidTime||times.length?'incomplete':'route';
    const profile=sample(rawProfile,160).map(p=>({...p,distanceKm:round(p.distanceKm)}));
    if(profile.length)profile[profile.length-1]={...profile[profile.length-1],distanceKm:round(dist/1000),altitude:clean.at(-1)?.ele??null,segment:profileRun};
    return {ok:true,points:pts.length,ignoredPoints:ignored,filledAltitudes,cleanPoints:clean.length,distanceKm:round(dist/1000),
      kind, routeType:parsed.recording?'track':'planned_route', timing:complete?'complete':invalidTime?'invalid':times.length?'partial':'missing',
      movingMinutes:complete&&movingAvailable?round(moving/60,1):null,elapsedMinutes:elapsed===null?null:round(elapsed,1),
      pauseMinutes:elapsed===null||!movingAvailable?null:round(Math.max(0,elapsed-moving/60),1),
      ascent:altitudeComplete?Math.round(ascent):null,descent:altitudeComplete?Math.round(descent):null,
      altitudeSource:altitudeComplete?'gpx_unverified':rawProfile.some(p=>p.altitude!==null)?'partial':'missing',
      start:complete&&first!==null?new Date(first).toISOString():null,
      sensors:sensors(clean),segmentCount,longGaps,profile,...terrain(clean,complete),splits:complete?splitKilometres(edges):[],analysisVersion:'gpx-v2',
      ...(keep?{track:{points:clean,raw:pts}}:{}),
    };
  }
  // js/core/activity-file.js reads TCX and FIT files with the same tools and the same rules.
  const xml={nettoyer:withoutAsides,valide:validXml,enfants:directElements,valeur:directValue,instant:timestamp,capteurs:sensorsOf};
  const api={WEB_MAX_CHARS,haversine,points,analyse,analysePoints,sensors,splitKilometres,xml};
  /** @type {any} */(root).TitanGpx=api;
  if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
