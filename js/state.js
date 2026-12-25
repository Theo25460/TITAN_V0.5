/* =========================================
   TITAN OS - STATE MANAGEMENT (DATA & SYNC)
   ========================================= */

window.TITAN_DB_STATUS = window.TITAN_DB_STATUS || { issues: [], softIssues: [] };
window.TITAN_DB_STATUS.issues = window.TITAN_DB_STATUS.issues || [];
window.TITAN_DB_STATUS.softIssues = window.TITAN_DB_STATUS.softIssues || [];
window.TITAN_CLOUD_SYNC_DELAY_MS = 2000;
window.TITAN_CACHE_RECONCILIATION_VERSION = 'v1';
const TITAN_PROFILE_SYNC_DIAG_KEY = 'titan_profile_sync_diag_v1';
const TITAN_CORE_DATA_TABLES = new Set(['mobs', 'bosses', 'sports', 'shop_items']);
const TITAN_SOFT_DATA_TABLES = new Set([
    'achievements_config',
    'global_config',
    'fun_stats',
    'talents',
    'user_achievements',
    'shop_history',
    'social_challenges'
]);

function isCloudUser() {
    return !!(window.state && window.state.user && window.state.user.id && !window.state.user.id.startsWith('guest_'));
}

function trackDbIssue(scope, error) {
    if (!error) return;
    if (typeof window.titanSetSyncStatus === 'function') {
        const conflict = String(error.message || '').includes('PROFILE_VERSION_CONFLICT');
        window.titanSetSyncStatus(error.code === 'OFFLINE_CACHE' ? 'offline' : 'error', conflict ? 'Modifié sur un autre appareil : recharge la page' : error.message || 'Sync partielle');
    }
    const issue = {
        scope,
        code: error.code || 'UNKNOWN',
        message: error.message || String(error)
    };
    window.TITAN_DB_STATUS.issues.push(issue);
    console.warn(`[TITAN DB] ${scope}:`, error);
}

function trackDbSoftIssue(scope, error) {
    if (!error) return;
    const issue = {
        scope,
        code: error.code || 'UNKNOWN',
        message: error.message || String(error)
    };
    window.TITAN_DB_STATUS.softIssues.push(issue);
    console.warn(`[TITAN DB][soft] ${scope}:`, error);
}

function recordProfileSyncDiagnostic(status, info = {}) {
    const entry = Object.assign({
        ownerId: window.state?.user?.id,
        status,
        at: new Date().toISOString()
    }, info);
    try { localStorage.setItem(TITAN_PROFILE_SYNC_DIAG_KEY, JSON.stringify(entry)); }
    catch (_) {}
    window.titanLastProfileSyncDiagnostic = entry;
    return entry;
}

window.titanGetProfileSyncDiagnostic = function() {
    const ownerId = window.state?.user?.id;
    if (!ownerId || window.titanAccountTransition?.active) return null;
    let cached;
    try { cached = JSON.parse(localStorage.getItem(TITAN_PROFILE_SYNC_DIAG_KEY) || 'null'); }
    catch (_) { /* Fall back to the diagnostic from this page. */ }
    return [cached, window.titanLastProfileSyncDiagnostic].find(entry => (entry?.ownerId || entry?.userId) === ownerId) || null;
};

function titanIsOptionalBackendMissing(error) {
    const text = `${error?.code || ''} ${error?.message || error || ''} ${error?.details || ''} ${error?.hint || ''}`.toLowerCase();
    return (
        text.includes('pgrst202') ||
        text.includes('pgrst205') ||
        text.includes('could not find the function') ||
        text.includes('could not find the table') ||
        text.includes('schema cache')
    );
}

function extractMissingColumn(error) {
    const text = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
    const patterns = [
        /'([^']+)' column/i,
        /column ['"]?([a-zA-Z0-9_]+)['"]?/i,
        /schema cache.*['"]([a-zA-Z0-9_]+)['"]/i
    ];
    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match && match[1]) return match[1];
    }
    return null;
}

function cloneStateForCloud(state) {
    try {
        return JSON.parse(JSON.stringify(state));
    } catch (e) {
        console.warn("[TITAN DB] Impossible de cloner l'etat avant sync cloud:", e);
        return state;
    }
}

function compactLocalTrainingDetails(details = {}) {
    const reward = details.serverReward && typeof details.serverReward === 'object' ? details.serverReward : null;
    const rewardMeta = details.rewardMeta && typeof details.rewardMeta === 'object' ? details.rewardMeta : null;
    const gpxStats = details.gpxStats && typeof details.gpxStats === 'object' ? {
        pace: details.gpxStats.pace || '',
        speed: details.gpxStats.speed || '',
        movingMinutes: Number(details.gpxStats.movingMinutes || 0),
        ascent: Number(details.gpxStats.ascent || 0),
        ...(details.gpxStats.durationSource === 'declared' ? { durationSource: 'declared' } : {})
    } : null;
    return {
        client_event_id: details.client_event_id,
        schemaVersion: details.schemaVersion,
        timezone: details.timezone,
        val1: Number(details.val1 || 0),
        val2: Number(details.val2 || 0),
        elevation: Number(details.elevation || 0),
        load: Number(details.load || 0),
        summary: String(details.summary || '').slice(0, 220),
        note: String(details.note || '').slice(0, 220),
        performedAt: String(details.performedAt || '').slice(0, 32),
        tags: Array.isArray(details.tags) ? details.tags.slice(0, 3) : [],
        exercises: Array.isArray(details.exercises) ? details.exercises.slice(0, 80).map(ex => ({
            name: String(ex?.name || '').slice(0, 80),
            weight: Number(ex?.weight || 0),
            sets: Number(ex?.sets || 0),
            reps: Number(ex?.reps || 0),
            rir: Number(ex?.rir || 0),
            totalReps: Number(ex?.totalReps || 0),
            volume: Number(ex?.volume || 0),
            setRows: Array.isArray(ex?.setRows) ? ex.setRows.slice(0, 30).map(set => ({ weight: Number(set?.weight || 0), reps: Number(set?.reps || 0), rir: Number(set?.rir || 0) })) : [],
            notes: String(ex?.notes || '').slice(0, 180)
        })) : [],
        bio: details.bio && typeof details.bio === 'object' ? {
            rpe: Number(details.bio.rpe || 0),
            sleep: Number(details.bio.sleep || 0),
            nutrition: Number(details.bio.nutrition || 0)
        } : null,
        extras: details.extras && typeof details.extras === 'object' ? details.extras : {},
        gpxStats,
        rewardMeta: rewardMeta ? {
            credits: Number(rewardMeta.credits || 0),
            weeklyCapped: rewardMeta.weeklyCapped === true,
            rulesVersion: rewardMeta.rulesVersion || ''
        } : null,
        serverReward: reward ? {
            xp: Number(reward.xp || 0),
            credits: Number(reward.credits || 0),
            weekly_xp_remaining: Number(reward.weekly_xp_remaining || 0)
        } : null
    };
}

function compactLocalTrainingLog(log = {}) {
    return {
        id: log.id || null,
        client_event_id: log.client_event_id || log.details?.client_event_id || null,
        syncStatus: log.syncStatus || "confirmed",
        revision: log.revision || 1,
        archived_at: log.archived_at || null,
        date: log.date || null,
        sport: log.sport || null,
        cat: log.cat || log.category || 'training',
        val: Number(log.val || 0),
        unit: log.unit || '',
        xp: Number(log.xp || 0),
        details: compactLocalTrainingDetails(log.details || {})
    };
}

/* V1.6.6: both snapshots drop the training history (the cloud profile keeps none, the local one its 50 latest rows), so it is not
   deep-copied first: on 10 000 sessions that copy cost 80 ms of every correction and every saved preference. */
const withoutHistory = state => state && typeof state === 'object' ? Object.assign({}, state, { history: [], archivedHistory: [] }) : state;
function cloneProfileStateForCloud(state) {
    const snapshot = cloneStateForCloud(withoutHistory(state));
    if (!snapshot || typeof snapshot !== 'object') return snapshot;
    snapshot.history = [];
    snapshot.archivedHistory = [];
    if (snapshot.user && Array.isArray(snapshot.user.purchase_history)) snapshot.user.purchase_history = [];
    snapshot.meta = Object.assign({}, snapshot.meta || {}, { historyAuthority: 'training_logs' });
    return snapshot;
}

function cloneStateForLocalStorage(state) {
    const isConnected = !!(state?.user?.id && !String(state.user.id).startsWith('guest_'));
    // A discovery session keeps its whole (short) history in the snapshot, as before.
    const snapshot = cloneStateForCloud(isConnected ? withoutHistory(state) : state);
    if (!snapshot || typeof snapshot !== 'object') return snapshot;
    snapshot.archivedHistory = [];
    if (!isConnected) return snapshot;

    const latest = (Array.isArray(state.history) ? state.history : [])
        .map(l => [Date.parse(l?.date), l]).sort((a,b)=>(b[0]||0)-(a[0]||0)).slice(0,50).map(e=>e[1]);
    snapshot.history = cloneStateForCloud(latest).map(compactLocalTrainingLog);
    if (snapshot.user && Array.isArray(snapshot.user.purchase_history)) snapshot.user.purchase_history = [];
    snapshot.meta = Object.assign({}, snapshot.meta || {}, {
        historyAuthority: 'training_logs',
        localHistoryWindow: 50
    });
    return snapshot;
}

function getStateUpdatedAtValue(state) {
    const raw = state?.meta?.updatedAt || state?.updatedAt || null;
    const value = raw ? Date.parse(raw) : 0;
    return Number.isFinite(value) ? value : 0;
}

function titanHashString(value) {
    let hash = 2166136261;
    const input = String(value || '');
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
}

function titanBuildCacheReconciliationPayload(state) {
    if (!state || typeof state !== 'object') return null;

    const user = state.user || {};
    const history = Array.isArray(state.history) ? state.history : [];
    const inventory = user.inventory || state.inventory || {};
    return {
        user: {
            id: user.id || null,
            name: user.name || user.username || null,
            level: Number(user.level || 1),
            xp: Number(user.xp || 0),
            credits: Number(user.credits || 0),
            avatar: user.avatar || null,
            inventory,
            unlockedAchievements: Array.isArray(user.unlockedAchievements) ? user.unlockedAchievements : [],
            unlockedTalents: Array.isArray(user.unlockedTalents) ? user.unlockedTalents : []
        },
        game: {
            bossLevel: Number(state.game?.bossLevel || 1),
            mobsDefeated: Number(state.game?.mobsDefeated || 0),
            storedDmg: Number(state.game?.storedDmg || 0)
        },
        history: history.map(log => ({
            id: log?.id || null,
            date: log?.date || null,
            sport: log?.sport || null,
            xp: Number(log?.xp || 0),
            val: Number(log?.val || 0)
        })),
        meta: {
            updatedAt: state.meta?.updatedAt || state.updatedAt || null,
            reconciliationVersion: window.TITAN_CACHE_RECONCILIATION_VERSION
        }
    };
}

function titanHasMeaningfulLocalProgress(state) {
    if (!state || !state.user) return false;
    const user = state.user;
    const history = Array.isArray(state.history) ? state.history : [];
    const inventory = user.inventory || state.inventory || {};
    return !!(
        user.avatar ||
        Number(user.level || 1) > 1 ||
        Number(user.xp || 0) > 0 ||
        Number(user.credits || 0) > 200 ||
        history.length > 0 ||
        Object.keys(inventory || {}).length > 1 ||
        (Array.isArray(user.unlockedAchievements) && user.unlockedAchievements.length > 0) ||
        (Array.isArray(user.unlockedTalents) && user.unlockedTalents.length > 0)
    );
}

window.titanMaybeSubmitCacheReconciliation = async function(localStateSnapshot) {
    if (!window.titanClient || !localStateSnapshot || !titanHasMeaningfulLocalProgress(localStateSnapshot)) return null;
    if (!window.titanClient.rpc || typeof window.titanClient.rpc !== 'function') return null;
    let storageKey = '';
    let signature = '';

    try {
        const sessionResult = await withTitanTimeout(window.titanClient.auth.getSession(), 4000, 'Session audit cache');
        const userId = sessionResult?.data?.session?.user?.id;
        if (!userId) return null;

        const localId = localStateSnapshot?.user?.id || '';
        if (localId && localId !== userId && !String(localId).startsWith('guest_')) return null;

        const payload = titanBuildCacheReconciliationPayload(localStateSnapshot);
        if (!payload) return null;

        // D1: the dedup signature leaves out meta.updatedAt, which saveState moves on every preference write and every sync: with it,
        // the 24 h dedup never held and a report was sent on every full sync (797 rows in production). The payload sent is unchanged.
        signature = titanHashString(JSON.stringify({ ...payload, meta: { ...payload.meta, updatedAt: null } }));
        storageKey = `titan_cache_reconciliation_${window.TITAN_CACHE_RECONCILIATION_VERSION}_${userId}`;
        const previous = safeObject(localStorage.getItem(storageKey));
        if (previous.signature === signature && Date.now() - Number(previous.sentAt || 0) < 24 * 60 * 60 * 1000) {
            return null;
        }

        const { data, error } = await withTitanTimeout(
            window.titanClient.rpc('titan_submit_cache_reconciliation', { p_local_state: payload }),
            6000,
            'Audit cache local'
        );

        if (error) {
            if (titanIsOptionalBackendMissing(error)) {
                trackDbSoftIssue('cache.reconciliation.optional', error);
                localStorage.setItem(storageKey, JSON.stringify({
                    signature,
                    sentAt: Date.now(),
                    skipped: true,
                    reason: error.code || 'OPTIONAL_BACKEND_MISSING'
                }));
                return null;
            }
            trackDbIssue('cache.reconciliation', error);
            return null;
        }

        localStorage.setItem(storageKey, JSON.stringify({
            signature,
            sentAt: Date.now(),
            reportId: data?.reportId || null
        }));

        const diff = data?.differences || {};
        const hasUsefulDiff = !!(
            diff.avatarDiff ||
            Number(diff.historyCountDelta || 0) > 0 ||
            Number(diff.levelDelta || 0) > 0 ||
            Number(diff.creditsDelta || 0) > 0 ||
            Number(diff.inventoryItemCountDelta || 0) > 0
        );

        if (hasUsefulDiff && typeof window.showNotification === 'function') {
            window.showNotification('info', 'AUDIT CACHE', 'Progression locale comparee au cloud. Rapport securise cree.');
        }

        return data;
    } catch (error) {
        if (titanIsOptionalBackendMissing(error)) {
            trackDbSoftIssue('cache.reconciliation.optional', error);
            if (storageKey && signature) {
                localStorage.setItem(storageKey, JSON.stringify({
                    signature,
                    sentAt: Date.now(),
                    skipped: true,
                    reason: error.code || 'OPTIONAL_BACKEND_MISSING'
                }));
            }
            return null;
        }
        trackDbIssue('cache.reconciliation', error);
        return null;
    }
};

function safeArray(value) {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }
    return [];
}

function safeObject(value) {
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (e) {
            return {};
        }
    }
    return {};
}

function mapDynamicCreature(creature, kind) {
    const metadata = safeObject(creature.metadata);
    const level = Number(creature.required_level || metadata.level || 1) || 1;
    const id = creature.slug || creature.id;
    if (kind === 'boss') {
        return {
            id,
            name: creature.name,
            baseHp: Number(metadata.hp_max || metadata.baseHp || (900 + level * 160)),
            weak: metadata.weakness || creature.required_grade || 'general',
            level,
            img: creature.image_url,
            desc: creature.description || '',
            source: 'creatures'
        };
    }
    return {
        id,
        name: creature.name,
        img: creature.image_url,
        desc: creature.description || '',
        weak: metadata.weakness || creature.required_grade || 'general',
        rarity: creature.rarity,
        required_level: level,
        type: creature.type,
        source: 'creatures'
    };
}

function dedupeById(rows) {
    const seen = new Set();
    return safeArray(rows).filter(row => {
        const key = String(row?.id || row?.name || '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

window.titanCleanProfileName = window.titanCleanProfileName || function(value) {
    const base = typeof window.titanSafeText === 'function'
        ? window.titanSafeText(value, 24)
        : String(value ?? '').replace(/[\u0000-\u001F\u007F<>]/g, '').slice(0, 24);
    try {
        return base.replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    } catch (_) {
        return base.replace(/[^A-Za-z0-9 _.'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    }
};

// Owner-bound, durable profile outbox. Training logs keep their existing separate queue.
let titanProfilePush = null;
let titanProfilePushOwner = null;
let titanProfileSendingSignature = null;
const titanProfileControls = new Map();
const titanProfilePulls = new Map();
const titanProfileDeletedOwners = new Set();
const TITAN_PROFILE_PREFS = ['name','avatar','weeklyGoalSessions','favoriteSports','favorites','schedule','gymRoutines','goals','sportGoals','onboardingComplete','preferredSports','units','theme','notifications','lastSessionSummary','cadencePauses','onboardedAt'];
const TITAN_PROFILE_EDITS = 'titan_profile_edits_v2_';
function titanProfilePreferences(state) {
    const user = {};
    for (const key of TITAN_PROFILE_PREFS) if (state?.user?.[key] !== undefined) user[key] = state.user[key];
    return { user, privacy: state?.user?.privacy || { publicProfile:false,showStats:false,socialPresence:false,friendRankings:false }, last_week_id:state?.user?.last_week_id || '', last_seen_news_version:state?.user?.last_seen_news_version || null };
}
function titanProfileCanonical(value) {
    const stable = v => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])) : v;
    return JSON.stringify(stable(value));
}
function titanProfileSignature(value) { return titanProfileCanonical(titanProfilePreferences(value)); }
function titanPlainObject(v) { return !!v && typeof v==='object' && !Array.isArray(v); }
function titanMergeProfilePreferences(base, local, cloud) {
    if(base===undefined || base===null) return JSON.parse(JSON.stringify(local));
    if(titanProfileCanonical(base)===titanProfileCanonical(local)) return cloud;
    if(base && local && cloud && typeof base==='object' && typeof local==='object' && typeof cloud==='object' && !Array.isArray(base) && !Array.isArray(local) && !Array.isArray(cloud)) {
        const merged={...cloud};
        for(const key of new Set([...Object.keys(base),...Object.keys(local)])) {
            if(titanProfileCanonical(base[key])===titanProfileCanonical(local[key])) continue;
            if(local[key]===undefined) delete merged[key];
            // V1.7.2: a key both devices created since the base (schedule.weeks of a new week) is merged key by key, not replaced.
            else merged[key]=titanMergeProfilePreferences(base[key]===undefined && titanPlainObject(local[key]) && titanPlainObject(cloud[key]) ? {} : base[key],local[key],cloud[key]);
        }
        return merged;
    }
    return local;
}
function titanProfileControl(owner) {
    if (!titanProfileControls.has(owner)) {
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem('titan_profile_control_v2_'+owner) || '{}'); } catch (_) {}
        titanProfileControls.set(owner, { accepted:saved.accepted, blocked:saved.blocked === true, retryAt:Number(saved.retryAt)||0, failures:Number(saved.failures)||0, timer:null });
    }
    const control = titanProfileControls.get(owner);
    // Another tab may have observed a conflict. Never ignore its durable circuit breaker.
    try { if (JSON.parse(localStorage.getItem('titan_profile_control_v2_'+owner)||'{}').blocked) control.blocked = true; } catch (_) {}
    return control;
}
function titanSaveProfileControl(owner, control) {
    localStorage.setItem('titan_profile_control_v2_'+owner,JSON.stringify({accepted:control.accepted,blocked:control.blocked,retryAt:control.retryAt,failures:control.failures}));
}
function titanProfileCopies(owner) {
    const copies = [];
    for(let i=0;i<localStorage.length;i++) {
        const key=localStorage.key(i);
        if (!key?.startsWith(TITAN_PROFILE_EDITS+owner+'_')) continue;
        const row=JSON.parse(localStorage.getItem(key));
        if (row?.owner===owner && row.preferences?.user) copies.push({...row,key});
    }
    return copies;
}
function titanProtectProfile(state, reason, uncertain=false) {
    const owner=state?.user?.id, signature=titanProfileSignature(state);
    const existing=titanProfileCopies(owner).find(row=>row.signature===signature && (!uncertain || row.baseline===null));
    if (existing) return existing.key;
    const key=TITAN_PROFILE_EDITS+owner+'_'+Date.now()+'_'+Math.random().toString(36).slice(2);
    localStorage.setItem(key,JSON.stringify({owner,signature,reason,at:new Date().toISOString(),version:state.meta?.profileVersion,baseline:!uncertain && titanProfileControl(owner).accepted?JSON.parse(titanProfileControl(owner).accepted):null,preferences:titanProfilePreferences(state)}));
    return key;
}
function titanProfileStatus(status,message) { try { window.titanSetSyncStatus?.(status,message); } catch (_) {} }
function titanProfileError(code) { return {code,message:code}; }
function titanIsProfileVersionConflict(error) { return String(error?.code)==='40001'||String(error?.message||'').includes('PROFILE_VERSION_CONFLICT'); }
function titanScheduleProfile(owner, delay) {
    const control=titanProfileControl(owner);
    if (control.timer || control.blocked) return;
    control.timer=setTimeout(()=>{control.timer=null;if(window.state?.user?.id===owner) pushProfileStateToCloud();},delay);
}
function pushProfileStateToCloud() {
    const owner=window.state?.user?.id;
    if (!window.titanClient || !isCloudUser()) return Promise.resolve(null);
    if (titanProfileDeletedOwners.has(owner)) return Promise.resolve(titanProfileError('PROFILE_OWNER_DELETED'));
    const control=titanProfileControl(owner);
    if (control.blocked) return Promise.resolve(titanProfileError('PROFILE_SYNC_REVIEW_REQUIRED'));
    if (titanProfilePulls.has(owner)) return Promise.resolve(titanProfileError('PROFILE_READ_IN_PROGRESS'));
    if (Date.now()<control.retryAt) return Promise.resolve(titanProfileError('PROFILE_SYNC_BACKOFF'));
    if (titanProfilePush) {
        if (titanProfilePushOwner===owner) return titanProfilePush;
        return titanProfilePush.then(()=>window.state?.user?.id===owner?pushProfileStateToCloud():titanProfileError('PROFILE_OWNER_CHANGED'));
    }
    if (control.accepted===titanProfileSignature(window.state)) return Promise.resolve(null);
    const client=window.titanClient, epoch=window.titanAccountTransition?.epoch;
    const current=()=>!titanProfileDeletedOwners.has(owner) && window.state?.user?.id===owner && window.titanClient===client && window.titanAccountTransition?.epoch===epoch;
    titanProfilePushOwner=owner;
    let waiting=false;
    titanProfilePush=Promise.resolve().then(async()=>{
        if (!current()) return titanProfileError('PROFILE_OWNER_CHANGED');
        const snapshot=cloneProfileStateForCloud(window.state);
        titanProfileSendingSignature=titanProfileSignature(snapshot);
        try { titanProtectProfile(snapshot,'pending'); } catch (_) { control.blocked=true;titanProfileStatus('error','Copie locale impossible : sauvegarde cloud suspendue pour protéger tes modifications.');return titanProfileError('PROFILE_LOCAL_BACKUP_FAILED'); }
        let error;
        if(!Number.isInteger(snapshot.meta?.profileVersion)) error=titanProfileError('PROFILE_READ_REQUIRED');
        else if (navigator.onLine===false) error=titanProfileError('PROFILE_OFFLINE');
        else {
            try { error=await pushProfileStateToCloudOnce({owner,client,current,snapshot}); }
            catch (cause) { error=cause; }
        }
        if(control.deleted) return titanProfileError('PROFILE_OWNER_DELETED');
        if (error) {
            const transient=!error.code || ['PROFILE_OFFLINE','PROFILE_READ_REQUIRED','TIMEOUT','FETCH_FAILED'].includes(error.code) || Number(error.status)>=500;
            // E4.1 (E1-R-10): being offline, or waiting for the first read of the profile, is not a failure of the server: it never
            // counts toward the six failures that block the outbox.
            waiting=['PROFILE_OFFLINE','PROFILE_READ_REQUIRED'].includes(error.code);
            if (!waiting) control.failures=Math.min(6,control.failures+1);
            control.blocked=titanIsProfileVersionConflict(error)||!transient||control.failures>=6;
            // Offline: no back-off, the « online » event sends it back as soon as the connection returns.
            control.retryAt=error.code==='PROFILE_OFFLINE'?0:Date.now()+Math.min(300000,30000*2**Math.max(0,control.failures-1));
            try { titanSaveProfileControl(owner,control); } catch (_) { control.blocked=true; }
            if (current()) titanProfileStatus('error',control.blocked?'Préférences locales conservées : compare les copies avant de les réappliquer.':'Sauvegarde en attente. Copie locale conservée ; nouvelle tentative espacée.');
            if (!control.blocked && navigator.onLine!==false) titanScheduleProfile(owner,Math.max(0,control.retryAt-Date.now()));
        } else {
            control.accepted=titanProfileSignature(snapshot);control.failures=0;control.retryAt=0;
            try {
                titanSaveProfileControl(owner,control);
                for (const row of titanProfileCopies(owner)) if(row.signature===control.accepted) localStorage.removeItem(row.key);
            } catch (_) { control.blocked=true; }
        }
        return error;
    }).catch(error=>{control.blocked=true;return error;}).finally(()=>{
        titanProfilePush=null;titanProfilePushOwner=null;titanProfileSendingSignature=null;
        // Waiting for the connection or for the first read is not a reason to send again in two seconds: « online » and the read do it.
        if (current() && !control.blocked && !control.failures && !waiting && control.accepted!==titanProfileSignature(window.state)) titanScheduleProfile(owner,window.TITAN_CLOUD_SYNC_DELAY_MS||2000);
        titanRenderProfileRecovery();
    });
    return titanProfilePush;
}

window.titanInvalidateProfileWrites=function(owner){
    titanProfileDeletedOwners.add(owner);
    const control=titanProfileControls.get(owner);
    if(control){control.deleted=true;if(control.timer)clearTimeout(control.timer);}
    titanProfileControls.delete(owner);
    if(window.state?.user?.id===owner)++titanProfileSyncGeneration;
};
window.titanGetProfileRecovery=function(){
    if(!isCloudUser() || window.titanAccountTransition?.active || titanProfileDeletedOwners.has(window.state.user.id)) return [];
    try { return titanProfileCopies(window.state.user.id); } catch (_) { return []; }
};
window.titanRestoreProfileRecovery=async function(key){
    const owner=window.state?.user?.id,row=window.titanGetProfileRecovery().find(r=>r.key===key);
    if(!row || !window.confirm?.('Réappliquer ces préférences à la version cloud actuelle ? Les champs de cette copie remplaceront les mêmes champs cloud. Les séances, XP et crédits ne changent pas.')) return false;
    const result=await window.syncWithSupabase();
    if(!result?.ok || window.state?.user?.id!==owner) return false;
    const desired=titanMergeProfilePreferences(row.baseline,row.preferences,titanProfilePreferences(window.state));
    for(const name of TITAN_PROFILE_PREFS) if(Object.prototype.hasOwnProperty.call(desired.user,name)) window.state.user[name]=desired.user[name];
    window.state.user.privacy=desired.privacy;
    window.state.user.last_week_id=desired.last_week_id;
    window.state.user.last_seen_news_version=desired.last_seen_news_version;
    const control=titanProfileControl(owner);control.blocked=false;control.failures=0;control.retryAt=0;
    titanSaveProfileControl(owner,control);
    const error=await window.saveState({forceCloud:true});
    if(!error && !control.blocked){localStorage.removeItem(row.key);titanRenderProfileRecovery();return true;}
    return false;
};
function titanRenderProfileRecovery(){
    if(typeof document.createElement!=='function' || !document.body) return;
    document.getElementById('titan-profile-recovery')?.remove();
    const copies=window.titanGetProfileRecovery();if(!copies.length) return;
    // Nothing to decide while the outbox still works by itself (a save on its way) or while the account is being read: the end of each redraws.
    if(titanProfilePulls.has(window.state.user.id) || !titanProfileControl(window.state.user.id).blocked) return;
    const owner=window.state.user.id, card=document.createElement('section');card.id='titan-profile-recovery';card.className='asc-card';card.style.padding='16px';
    const title=document.createElement('h2');title.textContent='Préférences locales à vérifier';card.appendChild(title);
    const help=document.createElement('p');help.textContent='Ces copies restent sur cet appareil. Compare-les à ton profil cloud avant de réappliquer. Les séances restent dans leur file séparée.';card.appendChild(help);
    for(const row of copies){
        const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
        summary.textContent='Copie du '+row.at;pre.textContent=JSON.stringify(row.preferences,null,2);pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';details.append(summary,pre);
        const button=(label,run)=>{const b=document.createElement('button');b.type='button';b.className='asc-btn asc-btn-secondary';b.textContent=label;b.addEventListener('click',()=>{if(window.state?.user?.id===owner&&!window.titanAccountTransition?.active)Promise.resolve().then(run).catch(()=>titanProfileStatus('error','La copie est conservée. Opération non confirmée.'));});details.appendChild(b);};
        button('Télécharger la copie',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(row,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='titan-preferences-locales.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
        button('Réappliquer ces préférences',()=>window.titanRestoreProfileRecovery(row.key));
        button('Garder le cloud et retirer cette copie',async()=>{if(!window.confirm('Retirer uniquement cette copie locale ? Télécharge-la d’abord si tu veux la conserver.'))return;const result=await window.syncWithSupabase();if(!result?.ok||window.state?.user?.id!==owner)return;localStorage.removeItem(row.key);if(!titanProfileCopies(owner).length){const c=titanProfileControl(owner);c.blocked=false;c.failures=0;titanSaveProfileControl(owner,c);}titanRenderProfileRecovery();});
        card.appendChild(details);
    }
    const host=document.querySelector('main')||document.body;host.prepend(card);
}
window.addEventListener('titan:history-updated',titanRenderProfileRecovery);
window.addEventListener('titan:account-changing',()=>document.getElementById('titan-profile-recovery')?.remove());
window.addEventListener('online',()=>{
    if(!isCloudUser()) return;
    const owner=window.state.user.id,control=titanProfileControl(owner);
    if(!titanProfileCopies(owner).length)return;
    if(!control.blocked && control.accepted!==titanProfileSignature(window.state)) titanScheduleProfile(owner,Math.max(0,control.retryAt-Date.now()));
});

async function pushProfileStateToCloudOnce(request) {
    const {owner,client,current,snapshot:stateSnapshot}=request;
    if(!current()) return titanProfileError('PROFILE_OWNER_CHANGED');
    const sessionResult=await withTitanTimeout(client.auth.getSession(),4000,'Session du profil');
    if(!current() || sessionResult?.data?.session?.user?.id!==owner || !sessionResult.data.session.access_token) return titanProfileError('AUTH_REQUIRED');
    const token=sessionResult.data.session.access_token;
    if (!window.titanClient || !isCloudUser()) return null;

    if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus('pending', 'Sauvegarde…');
    window.lastCloudSync = Date.now();
    const avatarValue = String(stateSnapshot.user.avatar || '').trim();
    const safeAvatar = /^avatar_\d+\.png$/i.test(avatarValue) || /^[a-z0-9_-]+_\d+\.(png|jpe?g|webp|gif)$/i.test(avatarValue)
        ? avatarValue
        : null;
    const updatePayload = {
        game_state: stateSnapshot,
        username: window.titanCleanProfileName(stateSnapshot.user.name) || 'Agent',
        avatar: safeAvatar,
        inventory: stateSnapshot.user.inventory,
        friend_code: stateSnapshot.user.friend_code,
        privacy: stateSnapshot.user.privacy || { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false },
        streak_count: stateSnapshot.user.streak_count,
        last_week_id: stateSnapshot.user.last_week_id,
        updated_at: new Date().toISOString()
    };

    if (stateSnapshot.user.last_seen_news_version) {
        updatePayload.last_seen_news_version = stateSnapshot.user.last_seen_news_version;
    }

    if (typeof window.titanClient.rpc === 'function') {
        try {
            const { data, error } = await withTitanTimeout(
                client.rpc('titan_save_profile_state', {
                    p_state: stateSnapshot,
                    p_username: updatePayload.username,
                    p_avatar: updatePayload.avatar,
                    p_inventory: updatePayload.inventory || {},
                    p_privacy: updatePayload.privacy || {},
                    p_streak_count: updatePayload.streak_count || 0,
                    p_last_week_id: updatePayload.last_week_id || '',
                    p_last_seen_news_version: updatePayload.last_seen_news_version || null
                }).setHeader('Authorization', 'Bearer '+token),
                7000,
                'Sauvegarde profil cloud'
            );

            if (!error) {
                if(data?.id!==owner || !Number.isInteger(data?.state_version)) return titanProfileError('PROFILE_RECEIPT_INVALID');
                if(!current()) return null;
                applyCloudProfileStateResult(data);
                localStorage.setItem(window.STATE_KEY,JSON.stringify(cloneStateForLocalStorage(window.state)));
                recordProfileSyncDiagnostic('synced', {
                    mode: 'rpc',
                    userId: stateSnapshot.user.id,
                    updatedAt: data?.updated_at || new Date().toISOString()
                });
                if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus(window.TitanQueue?.list().length ? 'pending' : 'cloud', window.TitanQueue?.list().length ? 'Séance(s) en attente' : 'Synchronisé');
                return null;
            }

            if(!current()) return error;
            recordProfileSyncDiagnostic('error', {
                mode: 'rpc_required',
                code: error.code || '',
                message: error.message || String(error)
            });
            trackDbIssue('profiles.state.rpc', error);
            return error;
        } catch (rpcError) {
            if(!current()) return rpcError;
            recordProfileSyncDiagnostic('error', {
                mode: 'rpc_required',
                code: rpcError?.code || '',
                message: rpcError?.message || String(rpcError)
            });
            trackDbIssue('profiles.state.rpc', rpcError);
            return rpcError;
        }
    }

    const error = new Error('PROFILE_STATE_RPC_REQUIRED');
    error.code = 'PROFILE_STATE_RPC_REQUIRED';
    recordProfileSyncDiagnostic('error', {
        mode: 'rpc_required',
        message: 'La progression cloud doit passer par titan_save_profile_state.'
    });
    if (typeof window.titanSetSyncStatus === 'function') {
        window.titanSetSyncStatus('error', 'Sauvegarde indisponible');
    }
    return error;
}

function applyCloudProfileStateResult(profileResult) {
    const profile = profileResult && typeof profileResult === 'object' ? profileResult : {};
    if (!window.state?.user) return;
    if (Number.isInteger(profile.state_version)) window.state.meta=Object.assign({},window.state.meta,{profileVersion:Math.max(Number(window.state.meta?.profileVersion)||0,profile.state_version)});
    if (profile.friend_code) window.state.user.friend_code = profile.friend_code;
    if (typeof profile.is_elite !== 'undefined') window.state.user.is_elite = profile.is_elite === true;
    if (typeof profile.is_tester !== 'undefined') window.state.user.is_tester = profile.is_tester === true;
    if (typeof profile.is_suspended !== 'undefined') window.state.user.is_suspended = profile.is_suspended === true;
    if (profile.last_seen_news_version) window.state.user.last_seen_news_version = profile.last_seen_news_version;
    if (typeof profile.credits !== 'undefined' && Number.isFinite(Number(profile.credits))) window.state.user.credits = Number(profile.credits);
    if (typeof profile.xp !== 'undefined' && Number.isFinite(Number(profile.xp))) window.state.user.xp = Number(profile.xp);
    if (typeof profile.level !== 'undefined' && Number.isFinite(Number(profile.level))) window.state.user.level = Number(profile.level);
}

window.safeProfileUpdate = async function(payload, userId) {
    if (!window.titanClient || !userId) return null;

    const cleanPayload = Object.assign({}, payload);
    const sensitiveKeys = ['game_state', 'credits', 'xp', 'level', 'inventory', 'streak_count', 'last_week_id'];
    if (sensitiveKeys.some(key => Object.prototype.hasOwnProperty.call(cleanPayload, key))) {
        const error = new Error('PROFILE_STATE_RPC_REQUIRED');
        error.code = 'PROFILE_STATE_RPC_REQUIRED';
        recordProfileSyncDiagnostic('blocked_direct_update', {
            keys: Object.keys(cleanPayload).filter(key => sensitiveKeys.includes(key)).join(',')
        });
        trackDbIssue('profiles.update.direct_blocked', error);
        return error;
    }
    for (let attempt = 0; attempt < 8; attempt++) {
        const { error } = await window.titanClient
            .from('profiles')
            .update(cleanPayload)
            .eq('id', userId);

        if (!error) return null;

        const missingColumn = extractMissingColumn(error);
        if (missingColumn && Object.prototype.hasOwnProperty.call(cleanPayload, missingColumn)) {
            console.warn(`[TITAN DB] Colonne profiles absente ignoree: ${missingColumn}`);
            delete cleanPayload[missingColumn];
            continue;
        }

        trackDbIssue('profiles.update', error);
        return error;
    }

    return null;
};

async function safeProfileInsert(payload) {
    const error = new Error('PROFILE_CREATE_RPC_REQUIRED');
    error.code = 'PROFILE_CREATE_RPC_REQUIRED';
    recordProfileSyncDiagnostic('blocked_direct_insert', {
        keys: Object.keys(payload || {}).join(',')
    });
    trackDbIssue('profiles.insert.direct_blocked', error);
    return error;
}

// 1. CHARGEMENT LOCAL
window.loadState = function() {
    try {
        const stored = localStorage.getItem(window.STATE_KEY);
        if (stored) {
            window.state = JSON.parse(stored);
            ensureStateIntegrity();
        } else {
            createDefaultState();
        }

        if (window.state && window.state.admin_message) {
            if (window.showNotification) window.showNotification('info', 'MESSAGE ADMIN', window.state.admin_message);
            else console.warn('[MESSAGE ADMIN]', window.state.admin_message);
            delete window.state.admin_message;
            saveState();
        }
    } catch (e) {
        console.error("Erreur lecture sauvegarde locale:", e);
        createDefaultState();
    }
};

// Discovery mode keeps ONE local identity per device, so coming back to discovery never orphans
// sessions or goals saved earlier on this device.
window.titanGuestId = function() {
    const key = 'titan_guest_device_id_v1';
    try {
        const existing = localStorage.getItem(key);
        if (existing && /^guest_[A-Za-z0-9_-]{6,64}$/.test(existing)) return existing;
        const id = 'guest_' + Date.now();
        localStorage.setItem(key, id);
        return id;
    } catch (_) {
        return 'guest_' + Date.now();
    }
};

// 2. VERIFICATION ET REPARATION DES DONNEES
window.ensureStateIntegrity = function() {
    if (!window.state) window.state = {};

    const previousUser = window.state.user || {};
    window.state.user = Object.assign({
        id: window.titanGuestId(),
        name: "Recrue",
        level: 1,
        xp: 0,
        credits: 0,
        dailyXp: 0,
        lastDailyReset: null,
        avatar: null,
        buffs: {},
        upgrades: { battery: 0, marketing: 0 },
        inventory: {},
        is_elite: false,
        is_tester: false,
        is_suspended: false,
        streak_count: 0,
        streak_shields: 1,
        last_week_id: "",
        friend_code: null,
        unlockedTalents: [],
        unlockedAchievements: [],
        records: {},
        disciplineBadges: {},
        disciplineGoals: {},
        physicalQualities: {},
        coachSnapshot: null,
        archetype: null,
        reputation: null,
        campaignProfession: null,
        freshnessScore: null,
        returnPlan: null,
        loadCalendar: [],
        personalRivals: [],
        contextualRecords: [],
        plateauSignal: null,
        cooldownGuide: null,
        regularityBadges: [],
        monthlyReports: [],
        relics: [],
        campaignSeason: { id: 'season-01', label: 'Cycle Ferrite', progress: 0 },
        guildRole: null,
        dailyHealth: null,
        recoveryCheckIns: [],
        lastSessionSummary: null,
        adventureJournal: [],
        weeklyGoalSessions: 3,
        privacy: { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false },
        unlockedTitles: ['title-recruit'],
        activeTitle: 'title-recruit',
        purchase_history: [],
        cosmetics: {
            unlocked: ['frame-standard', 'grenade-default', 'victory-standard'],
            active: {
                avatarFrame: 'frame-standard',
                grenadeSkin: 'grenade-default',
                victoryEffect: 'victory-standard'
            }
        }
    }, previousUser);

    if (isNaN(window.state.user.credits)) window.state.user.credits = 0;
    if (isNaN(window.state.user.xp)) window.state.user.xp = 0;
    if (isNaN(window.state.user.level)) window.state.user.level = 1;
    if (isNaN(window.state.user.dailyXp)) window.state.user.dailyXp = 0;
    if (isNaN(window.state.user.streak_count)) window.state.user.streak_count = 0;
    if (isNaN(window.state.user.streak_shields)) window.state.user.streak_shields = 1;
    if (typeof window.state.user.is_tester === 'undefined') window.state.user.is_tester = false;
    if (typeof window.state.user.is_elite === 'undefined') window.state.user.is_elite = false;
    if (typeof window.state.user.is_suspended === 'undefined') window.state.user.is_suspended = false;

    if (window.state.inventory && !previousUser.inventory) {
        window.state.user.inventory = window.state.inventory;
    }
    if (!window.state.user.inventory) window.state.user.inventory = {};
    if (!window.state.user.inventory.g_rusty && window.state.inventory?.g_rusty) {
        window.state.user.inventory.g_rusty = window.state.inventory.g_rusty;
    }
    window.state.inventory = window.state.user.inventory;

    if (!window.state.game) window.state.game = {};
    window.state.game = Object.assign({
        phase: 'BOSS',
        bossLevel: 1,
        storedDmg: 0,
        currentEnemy: null,
        mobsDefeated: 0,
        bestiary: {},
        adventureLog: [],
        zones: {},
        lastTrainingSport: null,
        lastTrainingFamily: null
    }, window.state.game);
    if (isNaN(window.state.game.storedDmg)) window.state.game.storedDmg = 0;
    if (isNaN(window.state.game.bossLevel)) window.state.game.bossLevel = 1;
    if (isNaN(window.state.game.mobsDefeated)) window.state.game.mobsDefeated = 0;

    if (!window.state.quests) window.state.quests = { daily: [], lastGen: null };
    if (!window.state.user.buffs) window.state.user.buffs = {};
    if (!window.state.user.upgrades) window.state.user.upgrades = { battery: 0, marketing: 0 };
    if (!window.state.user.unlockedTalents) window.state.user.unlockedTalents = [];
    if (!window.state.user.unlockedAchievements) window.state.user.unlockedAchievements = [];
    if (!window.state.user.records) window.state.user.records = {};
    if (!window.state.user.disciplineBadges) window.state.user.disciplineBadges = {};
    if (!window.state.user.disciplineGoals) window.state.user.disciplineGoals = {};
    if (!window.state.user.physicalQualities) window.state.user.physicalQualities = {};
    if (typeof window.state.user.coachSnapshot === 'undefined') window.state.user.coachSnapshot = null;
    if (typeof window.state.user.archetype === 'undefined') window.state.user.archetype = null;
    if (typeof window.state.user.reputation === 'undefined') window.state.user.reputation = null;
    if (typeof window.state.user.campaignProfession === 'undefined') window.state.user.campaignProfession = null;
    if (typeof window.state.user.freshnessScore === 'undefined') window.state.user.freshnessScore = null;
    if (typeof window.state.user.returnPlan === 'undefined') window.state.user.returnPlan = null;
    if (!Array.isArray(window.state.user.loadCalendar)) window.state.user.loadCalendar = [];
    if (!Array.isArray(window.state.user.personalRivals)) window.state.user.personalRivals = [];
    if (!Array.isArray(window.state.user.contextualRecords)) window.state.user.contextualRecords = [];
    if (typeof window.state.user.plateauSignal === 'undefined') window.state.user.plateauSignal = null;
    if (typeof window.state.user.cooldownGuide === 'undefined') window.state.user.cooldownGuide = null;
    if (!Array.isArray(window.state.user.regularityBadges)) window.state.user.regularityBadges = [];
    if (!Array.isArray(window.state.user.monthlyReports)) window.state.user.monthlyReports = [];
    if (!Array.isArray(window.state.user.relics)) window.state.user.relics = [];
    window.state.user.campaignSeason = Object.assign({ id: 'season-01', label: 'Cycle Ferrite', progress: 0 }, window.state.user.campaignSeason || {});
    if (typeof window.state.user.guildRole === 'undefined') window.state.user.guildRole = null;
    if (typeof window.state.user.dailyHealth === 'undefined') window.state.user.dailyHealth = null;
    if (!Array.isArray(window.state.user.recoveryCheckIns)) window.state.user.recoveryCheckIns = [];
    if (!Array.isArray(window.state.user.adventureJournal)) window.state.user.adventureJournal = [];
    if (isNaN(window.state.user.weeklyGoalSessions)) window.state.user.weeklyGoalSessions = 3;
    window.state.user.privacy = Object.assign({ publicProfile: false, showStats: false, socialPresence: false, friendRankings: false }, window.state.user.privacy || {});
    if (!window.state.user.unlockedTitles) window.state.user.unlockedTitles = ['title-recruit'];
    if (!window.state.user.unlockedTitles.includes('title-recruit')) window.state.user.unlockedTitles.unshift('title-recruit');
    if (!window.state.user.activeTitle) window.state.user.activeTitle = 'title-recruit';
    if (!window.state.user.purchase_history) window.state.user.purchase_history = [];
    if (!window.state.user.cosmetics) window.state.user.cosmetics = {};
    if (!Array.isArray(window.state.user.cosmetics.unlocked)) {
        window.state.user.cosmetics.unlocked = ['frame-standard', 'grenade-default', 'victory-standard'];
    }
    ['frame-standard', 'grenade-default', 'victory-standard'].forEach(id => {
        if (!window.state.user.cosmetics.unlocked.includes(id)) window.state.user.cosmetics.unlocked.push(id);
    });
    if (!window.state.user.cosmetics.active) window.state.user.cosmetics.active = {};
    if (!window.state.user.cosmetics.active.avatarFrame) window.state.user.cosmetics.active.avatarFrame = 'frame-standard';
    if (!window.state.user.cosmetics.active.grenadeSkin) window.state.user.cosmetics.active.grenadeSkin = 'grenade-default';
    if (!window.state.user.cosmetics.active.victoryEffect) window.state.user.cosmetics.active.victoryEffect = 'victory-standard';
    if (!window.state.history) window.state.history = [];
    if (!window.state.game.bestiary) window.state.game.bestiary = {};
    if (!window.state.game.adventureLog) window.state.game.adventureLog = [];
    if (!window.state.game.zones) window.state.game.zones = {};
    if (!window.state.meta) window.state.meta = {};

    window.state.user.isGuest = !window.state.user.id || window.state.user.id.startsWith('guest_');
};

// 3. CREATION D'UNE NOUVELLE SAUVEGARDE
function buildDefaultTitanState() {
    const state = {
        user: {
            id: window.titanGuestId(),
            name: "Recrue",
            level: 1,
            xp: 0,
            credits: 200,
            dailyXp: 0,
            lastDailyReset: null,
            avatar: null,
            buffs: {},
            upgrades: { battery: 0, marketing: 0 },
            inventory: { g_rusty: 3 },
            is_elite: false,
            is_tester: false,
            is_suspended: false,
            streak_count: 0,
            streak_shields: 1,
            last_week_id: "",
            friend_code: null,
            unlockedTalents: [],
            unlockedAchievements: [],
            records: {},
            disciplineBadges: {},
            disciplineGoals: {},
            physicalQualities: {},
            coachSnapshot: null,
            archetype: null,
            reputation: null,
            campaignProfession: null,
            freshnessScore: null,
            returnPlan: null,
            loadCalendar: [],
            personalRivals: [],
            contextualRecords: [],
            plateauSignal: null,
            cooldownGuide: null,
            regularityBadges: [],
            monthlyReports: [],
            relics: [],
            campaignSeason: { id: 'season-01', label: 'Cycle Ferrite', progress: 0 },
            guildRole: null,
            dailyHealth: null,
            recoveryCheckIns: [],
            lastSessionSummary: null,
            adventureJournal: [],
            weeklyGoalSessions: 3,
            privacy: { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false },
            unlockedTitles: ['title-recruit'],
            activeTitle: 'title-recruit',
            purchase_history: [],
            cosmetics: {
                unlocked: ['frame-standard', 'grenade-default', 'victory-standard'],
                active: {
                    avatarFrame: 'frame-standard',
                    grenadeSkin: 'grenade-default',
                    victoryEffect: 'victory-standard'
                }
            }
        },
        inventory: { g_rusty: 3 },
        game: { phase: 'BOSS', bossLevel: 1, storedDmg: 0, currentEnemy: null, mobsDefeated: 0, bestiary: {}, adventureLog: [], zones: {}, lastTrainingSport: null, lastTrainingFamily: null },
        history: [],
        quests: { daily: [], lastGen: null },
        meta: { updatedAt: new Date().toISOString() }
    };
    state.inventory = state.user.inventory;
    return state;
}

window.createDefaultState = function() {
    window.state = buildDefaultTitanState();
    saveState();
};

// 4. SAUVEGARDE (LOCALE & CLOUD)
window.saveState = function(options = {}) {
    if (!window.state) return;
    if(titanProfileDeletedOwners.has(window.state.user?.id)) return Promise.resolve(titanProfileError('PROFILE_OWNER_DELETED'));

    const saveOptions = (options === true) ? { forceCloud: true } : options;
    ensureStateIntegrity();
    // Caching an authoritative read is not a new local edit.
    if (!saveOptions.localOnly) window.state.meta.updatedAt = new Date().toISOString();
    localStorage.setItem(window.STATE_KEY, JSON.stringify(cloneStateForLocalStorage(window.state)));
    if(!saveOptions.localOnly && isCloudUser()) {
        const owner=window.state.user.id,control=titanProfileControl(owner);
        const uncertain=titanProfilePushOwner===owner && titanProfileSendingSignature && titanProfileSendingSignature!==titanProfileSignature(window.state);
        if(uncertain || control.accepted!==titanProfileSignature(window.state)) {
            try { titanProtectProfile(window.state,'pending',Boolean(uncertain)); }
            catch (_) { control.blocked=true;titanProfileStatus('error','Copie locale impossible : sauvegarde suspendue pour protéger tes modifications.');return Promise.resolve(titanProfileError('PROFILE_LOCAL_BACKUP_FAILED')); }
        }
    }
    if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus('local', 'Sur cet appareil');

    if (typeof window.updateGlobalUI === 'function') window.updateGlobalUI();

    if (!saveOptions.localOnly && window.titanClient && isCloudUser()) {
        const now = Date.now();
        const delay = window.TITAN_CLOUD_SYNC_DELAY_MS || 2000;
        const elapsed = now - (window.lastCloudSync || 0);
        const canSyncNow = saveOptions.forceCloud || !window.lastCloudSync || elapsed >= delay;

        if (canSyncNow) {
            if (window.cloudSyncTimer) {
                clearTimeout(window.cloudSyncTimer);
                window.cloudSyncTimer = null;
            }
            return pushProfileStateToCloud();
        } else {
            if (window.cloudSyncTimer) clearTimeout(window.cloudSyncTimer);
            window.cloudSyncTimer = setTimeout(() => {
                window.cloudSyncTimer = null;
                pushProfileStateToCloud();
            }, Math.max(100, delay - elapsed));
        }
    }
};

// 5. CHARGEMENT DONNEES SERVEUR (DATA GAME)
window.loadServerData = async function() {
    window.TITAN_DB_STATUS.issues = [];
    window.TITAN_DB_STATUS.softIssues = [];
    const CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000;
    // IDEA09: the shared catalogues (sports, shop, creatures...) change rarely. A copy younger than this is reused without asking the
    // server again; the per-account tables are always read. The admin screens always read the live catalogues.
    const CATALOG_REUSE_MS = 10 * 60 * 1000;
    // D1: past those 10 minutes, the sports catalogue (~880 KB) is reused only while the server says its version is unchanged
    // (titan_catalog_version_v1, a few bytes). Any doubt (no version, error, timeout, older than this) reads the table again.
    const SPORTS_VERSION_REUSE_MS = 7 * 24 * 60 * 60 * 1000;

    const cached = localStorage.getItem(window.CACHE_KEY);
    let cachedData = null;
    let cachedAt = 0;
    let cachedSportsVersion = '';
    let cachedSportsReadAt = 0;
    if (cached) {
        try {
            const parsedCache = JSON.parse(cached);
            cachedData = parsedCache && parsedCache.data ? parsedCache.data : parsedCache;
            // E4.1 (E1-R-08): the shared catalogues of the warm cache serve any account, its per-account lists only the account that
            // wrote them (a cache without owner is older than this rule: its account lists are dropped too).
            const cacheOwner = parsedCache && typeof parsedCache.owner === 'string' ? parsedCache.owner : null;
            if (cachedData && typeof cachedData === 'object' && cacheOwner !== (window.state?.user?.id || null)) {
                cachedData = Object.assign({}, cachedData, { userUnlocks: [], shopHistory: [], socialChallenges: [] });
            }
            cachedAt = Number(parsedCache?.cachedAt || 0);
            cachedSportsVersion = typeof parsedCache?.sportsVersion === 'string' ? parsedCache.sportsVersion : '';
            cachedSportsReadAt = Number(parsedCache?.sportsReadAt || cachedAt || 0);
            const cacheAge = cachedAt ? Date.now() - cachedAt : Number.POSITIVE_INFINITY;
            const cacheIsFresh = cacheAge <= CACHE_MAX_AGE_MS;
            if (cacheIsFresh) {
                applyGameData(cachedData);
                window.TITAN_DB_STATUS.cache = { source: 'warm-cache', stale: false, ageMs: cacheAge };
            }
        } catch (e) {
            console.error("Cache invalide", e);
        }
    }

    if (!window.titanClient) {
        if (cachedData && !window.TITAN_DB_STATUS.cache) {
            applyGameData(cachedData);
            window.TITAN_DB_STATUS.cache = { source: 'offline-cache', stale: true, ageMs: cachedAt ? Date.now() - cachedAt : null };
            trackDbSoftIssue('supabase.client', { code: 'OFFLINE_CACHE', message: 'Client Supabase indisponible, donnees serveur en cache.' });
        }
        return;
    }

    try {
        const queries = [
            ['mobs', window.titanClient.from('mobs').select('*')],
            ['bosses', window.titanClient.from('bosses').select('*').order('level', { ascending: true })],
            ['creatures', window.titanClient.from('creatures').select('*').eq('is_active', true).order('sort_order', { ascending: true })],
            ['talents', window.titanClient.from('talents').select('*')],
            ['sports', window.titanClient.from('sports').select('*')],
            ['achievements_config', window.titanClient.from('achievements_config').select('*')],
            ['global_config', window.titanClient.from('global_config').select('*')],
            ['fun_stats', window.titanClient.from('fun_stats').select('*')],
            ['user_achievements', isCloudUser() ? window.titanClient.from('user_achievements').select('achievement_id').eq('user_id', window.state.user.id) : Promise.resolve({ data: [] })],
            ['shop_items', window.titanClient.from('shop_items').select('*').eq('is_active', true)],
            ['shop_history', isCloudUser() ? window.titanClient.from('shop_history').select('*').eq('user_id', window.state.user.id) : Promise.resolve({ data: [] })],
            ['social_challenges', isCloudUser() ? window.titanClient.from('social_challenges').select('*').or(`challenger_id.eq.${window.state.user.id},opponent_id.eq.${window.state.user.id}`) : Promise.resolve({ data: [] })]
        ];

        const page=location.pathname.replace(/\.html$/, '');
        const catalogAge = cachedAt ? Date.now() - cachedAt : Number.POSITIVE_INFINITY;
        const reuseCatalog = catalogAge >= 0 && catalogAge <= CATALOG_REUSE_MS && !/admin/.test(page)
            && Array.isArray(cachedData?.sports) && cachedData.sports.length > 0;
        if (reuseCatalog) {
            const cachedKeyByTable = { mobs: 'mobs', bosses: 'bosses', creatures: 'creatures', talents: 'talents', sports: 'sports', achievements_config: 'achievements', global_config: 'globalConf', fun_stats: 'funStats', shop_items: 'shopItems' };
            queries.forEach((entry, index) => {
                const key = cachedKeyByTable[entry[0]];
                if (key) queries[index] = [entry[0], Promise.resolve({ data: Array.isArray(cachedData[key]) ? cachedData[key] : null, error: null })];
            });
            window.TITAN_DB_STATUS.catalogReused = true;
        }
        let sportsVersion = reuseCatalog ? cachedSportsVersion : '';
        let sportsReadAt = reuseCatalog ? cachedSportsReadAt : Date.now();
        if (!reuseCatalog) {
            // The version is read before the table: if the catalogue changes in between, the copy is newer than its version and the
            // next visit reads it again; the reverse order could keep an old copy under a new version.
            const sportsQuery = queries[4][1];
            queries[4] = ['sports', titanReadSportsCatalogVersion().then(version => {
                sportsVersion = version;
                const cachedSports = cachedData?.sports;
                // The ceiling counts from the last full read, not from the last visit: everyone reads the table at least weekly.
                const sportsAge = cachedSportsReadAt ? Date.now() - cachedSportsReadAt : Number.POSITIVE_INFINITY;
                if (version && version === cachedSportsVersion && sportsAge >= 0 && sportsAge <= SPORTS_VERSION_REUSE_MS
                    && !/admin/.test(page) && Array.isArray(cachedSports) && cachedSports.length > 0) {
                    window.TITAN_DB_STATUS.sportsReused = true;
                    sportsReadAt = cachedSportsReadAt;
                    return { data: cachedSports, error: null };
                }
                return sportsQuery;
            })];
        }
        const gamePage=/adventure|talents|boutique|trophies|admin/.test(page);
        const optional=new Set(['mobs','bosses','creatures','talents','fun_stats','shop_items','shop_history']);
        if(!gamePage)queries.forEach((entry,index)=>{if(optional.has(entry[0]))queries[index]=[entry[0],Promise.resolve({data:null,error:null})];});
        const DB_QUERY_TIMEOUT_MS = 10000;
        const results = await Promise.all(queries.map(([name, query]) => Promise.race([
            Promise.resolve(query),
            new Promise(resolve => {
                setTimeout(() => {
                    resolve({
                        data: null,
                        error: {
                            code: 'TIMEOUT',
                            message: `Chargement ${name} trop long, mode secours local.`
                        }
                    });
                }, DB_QUERY_TIMEOUT_MS);
            })
        ])));
        const fallbackKeyByTable = {
            mobs: 'mobs',
            bosses: 'bosses',
            creatures: 'creatures',
            talents: 'talents',
            sports: 'sports',
            achievements_config: 'achievements',
            global_config: 'globalConf',
            fun_stats: 'funStats',
            shop_items: 'shopItems',
            user_achievements: 'userUnlocks',
            shop_history: 'shopHistory',
            social_challenges: 'socialChallenges'
        };
        results.forEach((result, index) => {
            if (!result.error) return;
            const tableName = queries[index][0];
            const fallbackKey = fallbackKeyByTable[tableName];
            const fallbackValue = fallbackKey ? cachedData?.[fallbackKey] : null;
            const hasFallback = Array.isArray(fallbackValue);
            const isCoreTable = TITAN_CORE_DATA_TABLES.has(tableName);
            const isSoftTable = TITAN_SOFT_DATA_TABLES.has(tableName);
            const canRecoverLocally = hasFallback || isSoftTable || !isCoreTable;
            trackDbSoftIssue(tableName, Object.assign({}, result.error, {
                recoverable: canRecoverLocally,
                coreTable: isCoreTable
            }));
        });
        if (!results[4].error && Array.isArray(results[4].data) && results[4].data.length === 0) {
            trackDbSoftIssue('sports', {
                code: 'EMPTY_RESULT',
                message: 'Catalogue distant vide: conservation du catalogue local actif.',
                recoverable: true,
                coreTable: true
            });
        }

        const freshData = {
            mobs: results[0].data || cachedData?.mobs || [],
            bosses: results[1].data || cachedData?.bosses || [],
            creatures: results[2].data || cachedData?.creatures || [],
            talents: results[3].data || cachedData?.talents || [],
            sports: Array.isArray(results[4].data) && results[4].data.length
                ? results[4].data
                : (Array.isArray(cachedData?.sports) && cachedData.sports.length ? cachedData.sports : null),
            achievements: results[5].data || cachedData?.achievements || [],
            globalConf: results[6].data || cachedData?.globalConf || [],
            funStats: results[7].data || cachedData?.funStats || [],
            // E4.1 (E1-R-09): a read that failed keeps what this account already had, never an empty list.
            userUnlocks: results[8].error ? (cachedData?.userUnlocks || []) : (results[8].data || []),
            shopItems: results[9].data || cachedData?.shopItems || [],
            shopHistory: results[10].error ? (cachedData?.shopHistory || []) : (results[10].data || []),
            socialChallenges: results[11].error ? (cachedData?.socialChallenges || []) : (results[11].data || [])
        };

        applyGameData(freshData);
        if (window.TITAN_DB_STATUS.issues.length === 0 && window.TITAN_DB_STATUS.softIssues.length === 0) {
            localStorage.setItem(window.CACHE_KEY, JSON.stringify({
                version: 'v2',
                owner: window.state?.user?.id || null,
                cachedAt: reuseCatalog ? cachedAt : Date.now(),
                sportsVersion,
                sportsReadAt,
                data: freshData
            }));
            window.TITAN_DB_STATUS.cache = { source: 'network', stale: false, ageMs: 0 };
        }

        if (window.TITAN_DB_STATUS.issues.length > 0) {
            console.warn('[TITAN DB] Diagnostic masque cote utilisateur:', window.TITAN_DB_STATUS.issues);
        }
        if (window.TITAN_DB_STATUS.softIssues.length > 0) {
            console.warn('[TITAN DB] Tables non critiques en secours:', window.TITAN_DB_STATUS.softIssues);
        }
    } catch (err) {
        trackDbSoftIssue('loadServerData', err);
        console.warn("[TITAN OS] Erreur chargement serveur, mode secours actif", err);
    }
};

// D1: version of the sports catalogue, or '' when unknown (function not deployed, error, timeout). '' always means "read the table".
// A missing function is remembered for a day so that a server without the migration costs no extra request per page.
const TITAN_CATALOG_VERSION_ABSENT_KEY = 'titan_catalog_version_absent_at';
async function titanReadSportsCatalogVersion() {
    try {
        const absentAt = Number(localStorage.getItem(TITAN_CATALOG_VERSION_ABSENT_KEY) || 0);
        if (absentAt && Date.now() - absentAt >= 0 && Date.now() - absentAt < 24 * 60 * 60 * 1000) return '';
        const { data, error } = await withTitanTimeout(window.titanClient.rpc('titan_catalog_version_v1'), 2500, 'Version du catalogue');
        if (error) {
            if (error.code === 'PGRST202' || error.code === '42883') localStorage.setItem(TITAN_CATALOG_VERSION_ABSENT_KEY, String(Date.now()));
            return '';
        }
        localStorage.removeItem(TITAN_CATALOG_VERSION_ABSENT_KEY);
        const version = data && typeof data === 'object' && !Array.isArray(data) ? data.sports : null;
        return typeof version === 'string' ? version : '';
    } catch (e) {
        return '';
    }
}

window.applyGameData = function(data) {
    data = data || {};
    const dynamicCreatures = safeArray(data.creatures).filter(c => c && c.is_active !== false);
    const dynamicMobs = dynamicCreatures
        .filter(c => !['boss'].includes(String(c.type || '').toLowerCase()))
        .map(c => mapDynamicCreature(c, 'mob'));
    const dynamicBosses = dynamicCreatures
        .filter(c => String(c.type || '').toLowerCase() === 'boss')
        .map(c => mapDynamicCreature(c, 'boss'));

    if (data.mobs || data.creatures) {
        window.MOBS_DB = dedupeById([
            ...safeArray(data.mobs).map(m => ({ id: m.id, name: m.name, img: m.image_url, desc: m.description, weak: m.weakness, rarity: m.rarity, level: m.id, source: 'mobs' })),
            ...dynamicMobs
        ]);
    }
    if (data.bosses || data.creatures) window.BOSS_DB = dedupeById([
            ...safeArray(data.bosses)
                .map(b => ({ id: b.id, name: b.name, baseHp: b.hp_max, weak: b.weakness, level: b.level, img: b.image_url, desc: b.description || "", source: 'bosses' })),
            ...dynamicBosses
        ])
        .slice()
        .sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0))
        .map(b => ({ id: b.id, name: b.name, baseHp: b.baseHp, weak: b.weak, level: b.level, img: b.img, desc: b.desc || "", rarity: b.rarity, required_level: b.required_level, source: b.source }));
    if (data.achievements) window.ACHIEVEMENTS_DB = safeArray(data.achievements).map(a => ({ id: a.id, title: a.title, desc: a.description, icon: a.icon, target: a.target_value, reward: a.reward_credits, type: String(a.id || '').split('_')[0] }));

    window.TALENT_TREE = {};
    if (data.talents) {
        safeArray(data.talents).forEach(t => {
            window.TALENT_TREE[t.id] = { id: t.id, name: t.name, icon: t.icon, desc: t.description, cost: t.cost, stat: t.stat_modifier, bonus: t.bonus_value, prev: t.prerequisite_id, path: t.path, type: t.is_major ? 'major' : 'normal' };
        });
    }

    if (data.funStats) {
        window.FUN_STATS_DB = safeArray(data.funStats).map(f => ({ id: f.id, type: f.type, val: f.val, label: f.label, icon: f.icon }));
    }

    if (data.sports) {
        window.SPORTS_CONFIG = {};
        safeArray(data.sports).forEach(s => {
            if (s.is_active !== false) {
                window.SPORTS_CONFIG[s.id] = {
                    catalogSource: 'server',
                    label: s.label,
                    name: s.name || s.label,
                    slug: s.slug || s.id,
                    description: s.description || safeObject(s.tracking_summary).headline || '',
                    unit: s.unit,
                    xp: s.xp_multiplier,
                    cat: s.category,
                    icon: s.icon,
                    formType: s.form_type,
                    extraFields: safeArray(s.extra_fields),
                    requiredFields: safeObject(s.required_fields),
                    xpRules: safeObject(s.xp_rules),
                    xpFormula: safeObject(s.xp_formula),
                    creditsFormula: safeObject(s.credits_formula),
                    validationRules: safeObject(s.validation_rules),
                    suspiciousRules: safeObject(s.suspicious_rules),
                    balanceProfile: s.balance_profile || '',
                    trackingSummary: safeObject(s.tracking_summary),
                    trackingVersion: s.tracking_version || '',
                    sortOrder: Number(s.sort_order || 0)
                };
            }
        });
        if (typeof window.titanEnhanceSportsConfig === 'function') {
            window.titanEnhanceSportsConfig(window.SPORTS_CONFIG);
        }
        window.dispatchEvent(new CustomEvent('titan:catalog-ready', {
            detail: { count: Object.keys(window.SPORTS_CONFIG).length }
        }));
    }

    window.SHOP_DB = [];
    if (data.shopItems) {
        window.SHOP_DB = safeArray(data.shopItems).map(i => ({
            id: i.id,
            name: i.name,
            desc: i.description,
            price: i.price,
            type: i.type,
            category: i.category || i.type,
            icon: i.icon,
            effectVal: i.effect_val,
            cooldown: { type: i.cooldown_type, max: i.cooldown_max },
            requiresElite: i.requires_elite === true || i.elite_only === true,
            economyTier: i.economy_tier || null,
            cosmeticId: i.cosmetic_id || null
        }));
    }

    window.PURCHASE_HISTORY = safeArray(data.shopHistory);
    if (window.state && window.state.user && Array.isArray(window.PURCHASE_HISTORY)) {
        window.state.user.purchase_history = window.PURCHASE_HISTORY.map(p => ({
            item_id: p.item_id,
            itemId: p.item_id,
            purchased_at: p.purchased_at,
            date: p.purchased_at
        }));
    }
    window.ACTIVE_CHALLENGES = safeArray(data.socialChallenges);

    if (data.globalConf) {
        safeArray(data.globalConf).forEach(conf => {
            if (conf.is_active && conf.key === 'maintenance_mode' && conf.value === 'true') {
                if (window.GLOBAL_CONFIG) window.GLOBAL_CONFIG.maintenance_mode = true;
                if (typeof window.triggerMaintenanceScreen === 'function') window.triggerMaintenanceScreen();
            }
        });
    }

    if (data.userUnlocks && window.state && window.state.user) {
        window.state.user.unlockedAchievements = safeArray(data.userUnlocks).map(u => u.achievement_id);
    }
};

function withTitanTimeout(promise, timeoutMs, scope) {
    return Promise.race([
        Promise.resolve(promise),
        new Promise((resolve) => {
            setTimeout(() => {
                resolve({
                    data: null,
                    error: {
                        code: 'TIMEOUT',
                        message: `${scope} trop long, mode local.`
                    }
                });
            }, timeoutMs);
        })
    ]);
}

window.titanWithTimeout = withTitanTimeout;

// Separate raw profile preferences from cosmetics resolved by the authenticated server.
// This cache is memory-only and bound to its owner; never part of game_state/profile writes.
window.titanAppearanceAccess = null;
window.titanApplyAtelierAppearance = function(data, ownerId) {
    const u = window.state?.user;
    if (!u || u.id !== ownerId || !data || (data.owner && data.owner !== ownerId) || !Array.isArray(data.items) || !data.appearance || typeof data.appearance !== 'object') return false;
    const owned = data.items.filter(i => i.owned === true);
    const permanent = i => i.permanent === true || (typeof i.permanent === 'undefined' && i.unlock !== 'plus' && !i.plus_access);
    window.titanAppearanceAccess = {
        owner: ownerId, appearance: Object.assign({}, data.appearance),
        permanent: owned.filter(permanent).map(i => i.cosmetic),
        temporary: owned.filter(i => !permanent(i)).map(i => i.cosmetic),
        plusActive: data.plus?.active === true, endsAt: data.plus?.ends_at || null
    };
    u.appearance = Object.assign({}, data.appearance);
    u.is_elite = data.plus?.active === true;
    u.elite_ends_at = data.plus?.ends_at || null;
    if (Object.prototype.hasOwnProperty.call(data.plus || {}, 'refunded_at')) u.elite_refunded_at = data.plus.refunded_at;
    return true;
};
window.titanSyncAppearance = async function() {
    const ownerId = window.state?.user?.id;
    if (!ownerId || String(ownerId).startsWith('guest_') || !window.titanClient?.rpc) return false;
    try {
        const {data, error} = await withTitanTimeout(window.titanClient.rpc('titan_atelier'), 4000, 'Apparence');
        return !error && window.titanApplyAtelierAppearance(data, ownerId);
    } catch { return false; } // Old/missing RPC or offline: keep the conservative profile fallback.
};

window.titanRetry = async function(task, options = {}) {
    const retries = Math.max(0, parseInt(options.retries, 10) || 0);
    const delayMs = Math.max(0, parseInt(options.delayMs, 10) || 250);
    let lastError = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            return await task(attempt);
        } catch (error) {
            lastError = error;
            if (attempt < retries && delayMs > 0) {
                await new Promise(resolve => setTimeout(resolve, delayMs));
            }
        }
    }
    throw lastError;
};

// 6. SYNC PROFIL UTILISATEUR (AUTH)
let titanProfileSyncGeneration = 0;
window.titanAccountTransition = { active: false, owner: null, epoch: 0 };
function beginTitanAccountTransition(owner) {
    window.titanAccountTransition = { active: true, owner, epoch: window.titanAccountTransition.epoch + 1 };
    window.titanCloudHistoryLoadedAt = null;
    window.dispatchEvent(new CustomEvent('titan:account-changing'));
}
// The account saved on this device has no session any more (refresh token revoked, signed out elsewhere, or a confirmation link
// opened in a browser that still held another account): nothing would ever end the transition to "no account", so every page
// stayed on « Synchronisation du compte… ». It ends here the way « Se déconnecter » does: local copy cleared (sessions waiting to be
// sent are kept by titanSafeClearCache), then the login page, where the person signs in with the account they just confirmed.
let titanSessionEndHandled = false;
window.titanEndLostSession = function() {
    if (titanSessionEndHandled || /^\/(login|update-password)(\.html)?\/?$/.test(location.pathname)) return;
    titanSessionEndHandled = true;
    try { window.titanSafeClearCache?.(); } catch (_) {}
    location.replace('/login');
};
// Called synchronously by auth, before deferred profile/history work can run.
window.titanInvalidateAccountSession = function(owner) {
    ++titanProfileSyncGeneration;
    beginTitanAccountTransition(owner);
};
async function titanReadCloudProfile() {
    const client = window.titanClient;
    const generation = ++titanProfileSyncGeneration;
    let expectedOwner = window.state?.user?.id;
    const current = () => generation === titanProfileSyncGeneration
        && window.titanClient === client && window.state?.user?.id === expectedOwner;
    if (!client) {
        if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus('offline', 'Connexion indisponible');
        return;
    }

    // E4.1 (E1-R-10): the pull latches the profile outbox (blocked) while it replaces the state; a pull that fails gives the latch
    // back as it was, instead of leaving the account blocked behind a recovery card after one failed read.
    let latch = null, shownBefore = null;
    try {
        if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus('pending', 'Récupération…');
        const sessionResult = await withTitanTimeout(client.auth.getSession(), 4000, 'Session Supabase');
        if (!current()) return;
        if (sessionResult.error) {
            trackDbIssue('auth.session', sessionResult.error);
            return;
        }

        const { data: { session } } = sessionResult;
        if (!session) {
            if (expectedOwner && !String(expectedOwner).startsWith('guest_')) { beginTitanAccountTransition(null); window.titanEndLostSession(); return; }
            if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus('local', 'Sur cet appareil');
            return;
        }
        if (session.user.id !== expectedOwner) beginTitanAccountTransition(session.user.id);

        let { data: profile, error } = await withTitanTimeout(client
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle(), 4000, 'Profil Supabase');
        if (!current()) return;

        if (error) {
            trackDbIssue('profiles.select', error);
            return;
        }

        if(profile && profile.id!==session.user.id) throw new Error('PROFILE_OWNER_MISMATCH');
        if (!profile) {
            const signupName = session.user.user_metadata?.username || session.user.user_metadata?.full_name || "Agent";

            if (typeof client.rpc !== 'function' || !session.access_token) {
                const rpcRequiredError = new Error('PROFILE_CREATE_RPC_REQUIRED');
                rpcRequiredError.code = 'PROFILE_CREATE_RPC_REQUIRED';
                trackDbIssue('profiles.create.rpc', rpcRequiredError);
                return;
            }

            const initialState = expectedOwner === session.user.id ? window.state : buildDefaultTitanState();
            const stateSnapshot = cloneProfileStateForCloud(initialState);
            stateSnapshot.user.id = session.user.id;
            const { data: createdProfile, error: createProfileError } = await withTitanTimeout(
                client.rpc('titan_save_profile_state', {
                    p_state: stateSnapshot,
                    p_username: window.titanCleanProfileName(signupName) || 'Agent',
                    p_avatar: initialState.user.avatar || null,
                    p_inventory: initialState.user.inventory || {},
                    p_privacy: initialState.user.privacy || { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false },
                    p_streak_count: initialState.user.streak_count || 0,
                    p_last_week_id: initialState.user.last_week_id || '',
                    p_last_seen_news_version: initialState.user.last_seen_news_version || null
                }).setHeader('Authorization', `Bearer ${session.access_token}`),
                5000,
                'Creation profil RPC'
            );
            if (!current()) return;

            if (createProfileError) {
                trackDbIssue('profiles.create.rpc', createProfileError);
                return;
            }
            if (createdProfile && createdProfile.id !== session.user.id) throw new Error('PROFILE_OWNER_MISMATCH');
            recordProfileSyncDiagnostic('created', { mode: 'rpc', ownerId: session.user.id, userId: session.user.id });
            profile = createdProfile || { id: session.user.id, username: signupName, game_state: stateSnapshot };
        }

        if (profile.is_suspended === true) {
            const reason = profile.suspension_reason || "Compte suspendu par l'administration TITAN OS.";
            if (window.showNotification) window.showNotification('error', 'ACCES SUSPENDU', reason);
            else console.warn('[ACCES SUSPENDU]', reason);
            await client.auth.signOut();
            if (!current()) return;
            localStorage.removeItem(window.STATE_KEY);
            createDefaultState();
            saveState({ forceCloud: false });
            window.location.href = 'login.html';
            return;
        }

        window.TitanGa4?.confirmedSignup?.(session.user);
        if (!profile.friend_code) {
            if (client.rpc) {
                const { data: assignedCode, error: assignError } = await withTitanTimeout(
                    client.rpc('titan_assign_friend_code'),
                    4000,
                    'Generation code ami'
                );
                if (!current()) return;
                if (!assignError && assignedCode) {
                    profile.friend_code = assignedCode;
                } else if (assignError && assignError.code !== 'PGRST202') {
                    trackDbIssue('profiles.friend_code.assign', assignError);
                }
            }
        }

        if (!profile.friend_code) {
            const friendCodeError = new Error('FRIEND_CODE_RPC_REQUIRED');
            friendCodeError.code = 'FRIEND_CODE_RPC_REQUIRED';
            trackDbSoftIssue('profiles.friend_code.assign', friendCodeError);
        }

        const localStateBeforeSync = window.state ? cloneStateForCloud(window.state) : null;
        if (window.state?.user?.id === session.user.id) shownBefore = { owner: session.user.id, history: window.state.history || [], archived: window.state.archivedHistory || [] };
        const profileControl=titanProfileControl(session.user.id);
        const effectiveCloud={user:{...profile.game_state?.user,name:profile.username||profile.game_state?.user?.name,avatar:profile.avatar||profile.game_state?.user?.avatar,privacy:profile.privacy||profile.game_state?.user?.privacy,last_week_id:profile.last_week_id,last_seen_news_version:profile.last_seen_news_version}};
        if(localStateBeforeSync?.user?.id===session.user.id && localStateBeforeSync.meta?.profileVersion!==undefined && titanProfileSignature(localStateBeforeSync)!==titanProfileSignature(effectiveCloud) && profileControl.accepted!==titanProfileSignature(localStateBeforeSync)) titanProtectProfile(localStateBeforeSync,'cloud_reload');
        const localBelongsToSession = localStateBeforeSync?.user?.id === session.user.id;
        const keepLocalGameState = false;
        latch={owner:session.user.id,blocked:profileControl.blocked===true};
        profileControl.blocked=true;
        titanSaveProfileControl(session.user.id,profileControl);
        if (typeof window.titanMaybeSubmitCacheReconciliation === 'function') {
            window.titanMaybeSubmitCacheReconciliation(localStateBeforeSync);
        }
        // Only reconciliation results can establish a difference. Older clients
        // refreshed their local timestamp on every read, so dates alone prove nothing.

        if (!keepLocalGameState && profile.game_state && profile.game_state.user) {
            window.state = profile.game_state;
            // The former server (before the v300 update) drops these preferences: keep this device's value until
            // the server stores them; once it does, its value is present and wins.
            if (localBelongsToSession) ['cadencePauses', 'onboardedAt'].forEach((k) => {
                if (window.state.user[k] === undefined && localStateBeforeSync?.user?.[k] !== undefined) window.state.user[k] = localStateBeforeSync.user[k];
            });
        } else if (!localBelongsToSession) {
            window.state = buildDefaultTitanState();
        }
        ensureStateIntegrity();

        if (!keepLocalGameState && profile.credits !== null && typeof profile.credits !== 'undefined') window.state.user.credits = profile.credits;
        if (!keepLocalGameState && profile.level !== null && typeof profile.level !== 'undefined') window.state.user.level = profile.level;
        if (!keepLocalGameState && profile.xp !== null && typeof profile.xp !== 'undefined') window.state.user.xp = profile.xp;
        if (!keepLocalGameState && profile.inventory) window.state.user.inventory = profile.inventory;
        window.state.inventory = window.state.user.inventory;
        window.state.user.is_elite = (profile.is_elite === true);
        window.state.user.elite_ends_at = profile.elite_ends_at || null;
        window.state.user.elite_refunded_at = profile.elite_refunded_at || null;
        if (profile.appearance && typeof profile.appearance === 'object') window.state.user.appearance = profile.appearance;
        window.state.user.is_tester = (profile.is_tester === true);
        window.state.user.is_suspended = (profile.is_suspended === true);

        if (profile.username) window.state.user.name = profile.username;
        if (profile.avatar) window.state.user.avatar = profile.avatar;
        if (profile.privacy) window.state.user.privacy = Object.assign({ publicProfile: false, showStats: false, socialPresence: false, friendRankings: false }, profile.privacy || {});
        if (profile.streak_count !== undefined) window.state.user.streak_count = profile.streak_count;
        if (profile.last_week_id !== undefined) window.state.user.last_week_id = profile.last_week_id;
        if (profile.friend_code) window.state.user.friend_code = profile.friend_code;
        if (profile.last_seen_news_version) window.state.user.last_seen_news_version = profile.last_seen_news_version;

        window.state.user.id = profile.id || session.user.id;
        window.state.meta=Object.assign({},window.state.meta,{profileVersion:profile.state_version});
        expectedOwner = session.user.id;
        ensureStateIntegrity();
        if (!current()) return;
        // Only the server snapshot is acknowledged, never edits made during awaited history work.
        const confirmedProfileSignature=titanProfileSignature(window.state);
        profileControl.accepted=confirmedProfileSignature;
        if (window.titanAccountTransition.active) {
            window.titanAccountTransition = { ...window.titanAccountTransition, active: false, owner: expectedOwner };
            window.dispatchEvent(new CustomEvent('titan:account-changed'));
        }
        await window.titanSyncAppearance();
        if (!current()) return;

        /* V1.6.6 — Journal longue durée (js/core/history-window.js): with a complete copy on this device only the manifest and the
           changed rows travel; otherwise the rows come page by page by key and the first page is shown at once, marked partial. */
        const W=window.TitanHistoryWindow,owner=session.user.id;
        const serverRow=l=>l&&l.id&&(!l.syncStatus||l.syncStatus==='confirmed')&&(!l.user_id||l.user_id===owner);
        const shownRows=()=>[...(window.state.history||[]),...(window.state.archivedHistory||[])].filter(serverRow);
        const entry=await window.TitanQueue.readHistoryEntry?.(owner).catch(()=>null);
        if (!current()) return;
        const cached=entry?.coverage?.complete?{rows:entry.logs.filter(serverRow),coverage:entry.coverage}:null;
        const startedFrom=shownRows();
        const withQueue=async confirmedRows=>{
            await window.TitanQueue.migrate();
            if (!current()) return [];
            const pending=await window.TitanQueue.refresh();
            const ids=new Set(confirmedRows.map(l=>l.client_event_id));
            return pending.filter(i=>i.ownerId===owner&&!ids.has(i.payload.details.client_event_id)).map(i=>({...i.payload,id:i.payload.details.client_event_id,client_event_id:i.payload.details.client_event_id,cat:i.payload.category,xp:0,syncStatus:i.status}));
        };
        const show=async(rows,coverage)=>{
            const confirmed=rows.map(l=>({...l,cat:l.category||l.cat,syncStatus:'confirmed'}));
            const provisional=await withQueue(confirmed);
            if (!current()) return null;
            window.titanSetHistoryCoverage?.(owner,coverage);
            window.state.archivedHistory=confirmed.filter(l=>l.archived_at);
            window.state.history=[...confirmed.filter(l=>!l.archived_at),...provisional];
            return confirmed;
        };
        let partialShown=0;
        // While true the journal says « La suite se charge » under a partial copy; a failed read ends it (titan:history-error).
        window.titanHistoryLoading=true;
        const historyResult = await W.refresh(client,owner,cached,{onPage:async(rows,coverage)=>{
            // Nothing complete on screen yet: the first page is shown at once, marked partial, and the journal is usable while the
            // rest arrives (each later page redrawn would cost more than it shows).
            if (!current()||partialShown||window.titanHistoryCoverageOf?.(owner)?.complete) return;
            partialShown=rows.length;
            const shown=await show(W.reconcile(shownRows(),rows,[],startedFrom),coverage);
            if (!shown) return;
            window.TitanQueue.saveHistory(owner,shown,coverage).catch(()=>{});
            window.dispatchEvent(new CustomEvent('titan:history-updated'));
        }}).finally(()=>{window.titanHistoryLoading=false;});
        if (!current()) return;
        // A correction confirmed while the refresh was reading keeps its newer revision.
        const confirmed=await show(W.reconcile(shownRows(),historyResult.rows,historyResult.removed,startedFrom),historyResult.coverage);
        if (!confirmed||!current()) return;
        await window.TitanQueue.saveHistory(owner,confirmed,historyResult.coverage);
        if (!current()) return;
        window.titanCloudHistoryLoadedAt=Date.now();
        window.titanHistoryRefreshStats=historyResult.stats;
        window.state.meta=Object.assign({},window.state.meta,{profileVersion:profile.state_version,historyTotal:historyResult.coverage.total});
        profileControl.accepted=confirmedProfileSignature;
        // A copy identical to what the server has just returned protects nothing: only its receipt was lost (page left before the reply, another
        // tab). Same rule as after a save. A compensating intent (pending, without baseline) stays: the write it corrects may still land.
        for (const row of titanProfileCopies(expectedOwner)) if (row.signature===confirmedProfileSignature && (row.baseline || row.reason!=='pending')) localStorage.removeItem(row.key);
        profileControl.blocked=titanProfileCopies(expectedOwner).length>0;
        profileControl.failures=0;profileControl.retryAt=0;
        titanSaveProfileControl(expectedOwner,profileControl);
        latch=null;
        window.dispatchEvent(new CustomEvent('titan:history-updated'));

        // Legacy wagers are not settled by the browser.

        ensureStateIntegrity();
        saveState({ localOnly: !keepLocalGameState, forceCloud: keepLocalGameState });
        if (typeof window.updateGlobalUI === 'function') window.updateGlobalUI();
        if (document.getElementById('history-list') && typeof window.renderHistory === 'function') window.renderHistory();
        if (document.getElementById('sports-grid') && typeof window.renderSports === 'function') window.renderSports();
        if (profileControl.blocked) titanProfileStatus('error','Préférences locales protégées : compare les copies avant de les réappliquer.');
        else if (typeof window.titanSetSyncStatus === 'function') window.titanSetSyncStatus(window.TitanQueue?.list().length ? 'pending' : 'cloud', window.TitanQueue?.list().length ? 'Séance(s) en attente' : 'Synchronisé');
        return {ok:true,owner:expectedOwner};
    } catch (e) {
        if (latch) { try { const c=titanProfileControl(latch.owner); c.blocked=latch.blocked || titanProfileCopies(latch.owner).some((row)=>row.reason!=='pending'); titanSaveProfileControl(latch.owner,c); } catch (_) {} }
        if (!current()) return;
        // E4.1 (E1-R-10): the profile replaced the state before the history phase; when that phase fails, the journal shown before the
        // read comes back instead of an empty journal (the device's copy is still the truth until the next read).
        if (shownBefore && shownBefore.owner === window.state?.user?.id && !(window.state.history || []).length && shownBefore.history.length) {
            window.state.history = shownBefore.history; window.state.archivedHistory = shownBefore.archived;
            window.dispatchEvent(new CustomEvent('titan:history-updated'));
        }
        console.error("Erreur Sync:", e);
        trackDbIssue('syncWithSupabase', e);
        window.dispatchEvent(new CustomEvent('titan:history-error'));
    }
};

window.syncWithSupabase=function(){
    const owner=window.state?.user?.id,client=window.titanClient;
    if(titanProfileDeletedOwners.has(owner))return Promise.resolve({ok:false});
    // An explicit newer refresh supersedes older reads through titanProfileSyncGeneration.
    const promise=Promise.resolve().then(async()=>{
        if(titanProfilePush) await titanProfilePush;
        if(window.state?.user?.id!==owner || window.titanClient!==client) return;
        return titanReadCloudProfile();
    }).finally(()=>{if(titanProfilePulls.get(owner)===promise)titanProfilePulls.delete(owner);titanRenderProfileRecovery();});
    titanProfilePulls.set(owner,promise);return promise;
};

window.checkDailyReset = async function() {
    if (!window.state) return;
    const todayDateStr = new Date().toISOString().split('T')[0];
    if (window.state.user.lastDailyReset !== todayDateStr) {
        window.state.user.dailyXp = 0;
        window.state.user.lastDailyReset = todayDateStr;
        saveState();
    }
};

function generateFriendCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "TN-";
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}
