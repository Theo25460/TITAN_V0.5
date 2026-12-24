/* The milestones of the level, as the old Profil shows them until L7 takes them away; the places found on foot are proven in
   adventureMap.test.tsx, the milestones of the notebook in adventureNotebook.test.tsx. */
import {fireEvent,render,screen} from '@testing-library/react-native';
const mockNavigate=jest.fn(),mockSync=jest.fn(async()=>{}),mockRefresh=jest.fn(async()=>{}),mockState:{value:any}={value:{}};
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('../src/data/journey',()=>({useJourney:()=>mockState.value}));
jest.mock('../src/components/RewardReveal',()=>({RewardReveal:()=>null}));
const {CareerMilestones}=require('../src/components/JourneyCard');
const at='2026-11-05T12:00:00Z';
const snapshot=()=>({version:1,owner:'owner-a',configVersion:1,totalSteps:12000,goal:30000000,today:{day:'2026-11-05',steps:4000,sources:['health_connect'],updatedAt:at},discoveries:[{id:'a',steps:10000,world:'aube',name:'La première trace',story:'La brume se lève.',kind:'milestone',earnedAt:at},{id:'b',steps:30000,world:'aube',name:'Le refuge',story:'Une lumière sur le chemin.',kind:'milestone',earnedAt:null}],career:{level:8,milestones:[{id:'c5',level:5,title:'Premier souvenir',description:'Tes premières séances.',earnedAt:at},{id:'c10',level:10,title:'Passeur',description:'Ton prochain souvenir.',earnedAt:null}]}});
beforeEach(()=>{mockNavigate.mockClear();mockSync.mockClear();mockState.value={snapshot:snapshot(),loading:false,error:null,busy:false,refresh:mockRefresh,sync:mockSync};});
test('career next milestone and earned origin are separate',()=>{render(<CareerMilestones owner="owner-a"/>);expect(screen.getByText(/Niveau 10.*Passeur/)).toBeTruthy();fireEvent.press(screen.getByText('Mes jalons de carrière'));expect(screen.getByText('Premier souvenir')).toBeTruthy();expect(screen.getByText(/Confirmé le/)).toBeTruthy();});
