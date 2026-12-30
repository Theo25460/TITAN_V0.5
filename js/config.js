/* =========================================
   TITAN OS SPORT - CONFIGURATION PUBLIQUE
   ========================================= */

// 1. PARAMÈTRES SYSTÈME
window.GAME_SETTINGS = { version: "300.0" };
window.TITAN_ASSET_VERSION = "300.0";
window.STATE_KEY = 'titan_os_v12_save';
window.CACHE_KEY = 'titan_data_cache_v2';
window.XP_PER_LEVEL_BASE = 2200;
window.AD_INTERVAL_MS = 5 * 60 * 1000; // 5 Minutes
window.TITAN_ENABLE_DEV_TOOLS = false;
window.TITAN_ECONOMY = {
    startingCredits: 200,
    chatGlobalCost: 2,
    chatGuildCost: 3,
    guildCreateCost: 3000,
    freeMessageMaxLength: 280,
    eliteMessageMaxLength: 700,
    globalRetentionHours: 48,
    guildRetentionHours: 72,
    weeklyXpCap: 9600,
    weeklyCreditCap: 1800,
    eliteCapMultiplier: 1,
    shop: {
        chargeWeeklyLimit: 2,
        adDailyLimit: 1,
        adWeeklyLimit: 3,
        adRewardCap: 120,
        chargePriceFloor: 450,
        upgradeBasePrice: 1400,
        upgradeStepPrice: 1150,
        cosmeticCreditsPrice: 650,
        eliteCosmeticsAreVisualOnly: true
    },
    sinks: {
        guildCreate: 3000,
        chatGlobal: 2,
        chatGuild: 3,
        wagerMin: 50,
        wagerMax: 5000
    },
    pacing: {
        targetEndgameWeeks: 52,
        maxRewardSessionsPerWeekHint: 8,
        noXpForRecoveryCheckin: true
    }
};

// 2. CONFIG GLOBALE
window.GLOBAL_CONFIG = { maintenance_mode: false, welcome_message: "" };
window.TITAN_PADDLE = {
    environment: "production",
    clientToken: "live_afddf554625dd67ecb8a03be847",
    elitePriceId: "pri_01ks2mt9tspkhweawb55w7w8nd"
};
// Founder decision of 21/10/2026: Paddle stays disabled and no purchase is offered on the web. The Paddle code and its history are
// kept; this switch (off) keeps the web checkout unreachable even if a button reappears. Do not turn it on without a new decision.
window.TITAN_PAYMENTS = {
    webCheckout: false
};
// ADR-004: TITAN+ through Google Play Billing inside the Android app. Off until the Play Console product, the server
// secrets and a licence-tester trial exist; the web (Paddle) path is unchanged either way.
window.TITAN_PLAY_BILLING = {
    enabled: false,
    productId: "titan_plus"
};
// N4 : l'hébergeur de la carte de TITAN (docs/CARTE.md). Le seul hôte que la carte appelle, et seulement quand une carte s'ouvre. Tant qu'il
// n'existe pas, le tracé se dessine sans fond. Le même hôte est dans la CSP (netlify.toml) et dans docs/third-party-hosts.json.
window.TITAN_CARTE = {
    base: "https://carte.titan-app.fr"
};
window.TITAN_EXTERNAL_URLS = {
    supportEmail: "titanteam.app@gmail.com",
    // E1: the address the account e-mails (confirmation, new password) are sent from. It is set in the Supabase dashboard
    // (Authentication > SMTP); the sign-in page shows it so a player can find the e-mail in the junk folder. Keep both in step.
    authSenderEmail: "officielle.team@titan-app.fr",
    supportMailto: "mailto:titanteam.app@gmail.com?subject=Feedback%20TITAN%20OS",
    discord: "https://discord.gg/tbgQAAAxrU",
    adsEnabled: false,
    adcashScript: "https://acscdn.com/script/aclib.js",
    adcashAutoTagZoneId: "illqcraznp",
    adcashInPagePushZoneId: "11300038",
    adcashInterstitialZoneId: "11300046",
    adcashInPageMaxAds: 2
};

// 3. CLIENT SUPABASE
window.TITAN_SUPABASE_URL = 'https://oubmftfufwwzwpgvrcag.supabase.co';
window.TITAN_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im91Ym1mdGZ1Znd3endwZ3ZyY2FnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxOTMyODAsImV4cCI6MjA3OTc2OTI4MH0.sjv09LUsG2ALY7AsJbA-0f8SB6YCDYLIQEiqcQxdfrU';
const SUPABASE_URL = window.TITAN_SUPABASE_URL;
const SUPABASE_KEY = window.TITAN_SUPABASE_ANON_KEY;
window.titanClient = null;

// F14: a calm outage (js/core/serveur-calme.js). Every request to the database goes through here; after three server errors in a row the
// secondary readings wait for a random time. Sending a session, signing in and every write always pass. A page without the module asks directly.
const TITAN_SERVEUR_CALME_KEY = 'titan_serveur_calme_v1';
// js/avance.js may already have asked for the account: the same request takes that answer, once.
const titanDemander = (input, init) => window.titanAvance?.prendre(input, init) || fetch(input, init);
const titanServeurCalme = window.TitanServeurCalme?.creer({
    fetch: titanDemander,
    enLigne: () => navigator.onLine !== false,
    memoire: {
        lire: () => localStorage.getItem(TITAN_SERVEUR_CALME_KEY),
        ecrire: value => (value ? localStorage.setItem(TITAN_SERVEUR_CALME_KEY, value) : localStorage.removeItem(TITAN_SERVEUR_CALME_KEY))
    },
    // js/main.js reads the account again, only if the page is looked at.
    surEssai: () => window.dispatchEvent(new CustomEvent('titan:serveur-essai')),
    // Every screen already knows how to read again when the network returns: a server that answers again is the same thing for them.
    surRetour: () => { window.dispatchEvent(new CustomEvent('titan:serveur-revenu')); window.dispatchEvent(new Event('online')); }
});
window.titanFetch = (input, init) => (titanServeurCalme ? titanServeurCalme.fetch(input, init) : titanDemander(input, init));
if (titanServeurCalme) {
    // The person acts, comes back or finds the network again: the next reading may try at once.
    for (const name of ['click', 'online', 'pageshow']) window.addEventListener(name, titanServeurCalme.geste, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') titanServeurCalme.geste(); }, true);
}

window.TITAN_SUPABASE_CLIENT_OPTIONS = {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        flowType: 'pkce',
        // This predicate filters implicit callbacks. The SDK still recognises PKCE codes with a local verifier.
        detectSessionInUrl: () => false,
        storageKey: 'titan_supabase_auth_v1'
    },
    global: {
        fetch: window.titanFetch,
        headers: {
            'x-client-info': `titan-os-web/${window.GAME_SETTINGS?.version || 'unknown'}`
        }
    },
    realtime: {
        params: {
            eventsPerSecond: 5
        }
    }
};

// Recovery links can open in a different mail browser. Their credentials belong to the reset tab only.
const TITAN_RECOVERY_STORAGE_KEY = 'titan_password_recovery_v1';
let titanRecoveryClient = null;
window.clearTitanRecoverySession = function() {
    try { window.sessionStorage.removeItem(TITAN_RECOVERY_STORAGE_KEY); } catch (_) {}
};
window.initTitanRecoveryClient = function() {
    if (titanRecoveryClient) return titanRecoveryClient;
    if (typeof window.supabase?.createClient !== 'function') return null;
    const url = new URL(window.location.href);
    const resetPage = /^\/update-password(?:\.html)?\/?$/.test(url.pathname);
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (resetPage && (fragment.has('access_token') || fragment.has('error') || url.searchParams.has('error') || url.searchParams.has('code') || url.searchParams.has('token_hash'))) {
        window.clearTitanRecoverySession();
    }
    let storage;
    if (resetPage) { try { storage = window.sessionStorage; } catch (_) {} }
    titanRecoveryClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
            flowType: 'implicit', autoRefreshToken: false, persistSession: Boolean(storage), storage,
            storageKey: TITAN_RECOVERY_STORAGE_KEY,
            detectSessionInUrl: (_url, params) => resetPage && fragment.get('type') === 'recovery' && params.access_token === fragment.get('access_token')
        }
    });
    return titanRecoveryClient;
};
window.TITAN_SUPABASE_STATUS = window.TITAN_SUPABASE_STATUS || {
    state: 'idle',
    ready: false,
    url: SUPABASE_URL,
    lastCheckedAt: null,
    lastError: null,
    authReachable: false,
    progressionAuthority: 'unknown'
};

function titanSerializeSupabaseError(error) {
    if (!error) return null;
    return {
        code: error.code || error.name || 'SUPABASE_ERROR',
        message: error.message || String(error)
    };
}

function titanSetSupabaseStatus(state, patch = {}) {
    window.TITAN_SUPABASE_STATUS = Object.assign({}, window.TITAN_SUPABASE_STATUS || {}, patch, {
        state,
        lastCheckedAt: new Date().toISOString()
    });
    return window.TITAN_SUPABASE_STATUS;
}

function titanSupabaseTimeout(promise, timeoutMs, label) {
    return Promise.race([
        promise,
        new Promise((_, reject) => {
            setTimeout(() => {
                const error = new Error(`${label || 'Supabase'} timeout`);
                error.code = 'SUPABASE_TIMEOUT';
                reject(error);
            }, timeoutMs);
        })
    ]);
}

window.titanGetSupabaseConnectionStatus = function() {
    return Object.assign({}, window.TITAN_SUPABASE_STATUS || {});
};

window.initTitanSupabaseClient = function() {
    if (window.titanClient) return window.titanClient;
    if (!SUPABASE_URL || !SUPABASE_KEY) {
        titanSetSupabaseStatus('config_missing', {
            ready: false,
            lastError: { code: 'SUPABASE_CONFIG_MISSING', message: 'URL ou cle Supabase absente.' }
        });
        return null;
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        titanSetSupabaseStatus('library_missing', {
            ready: false,
            lastError: { code: 'SUPABASE_LIBRARY_MISSING', message: 'Librairie Supabase non chargee.' }
        });
        return null;
    }

    try {
        window.titanClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, window.TITAN_SUPABASE_CLIENT_OPTIONS);
        titanSetSupabaseStatus('client_ready', {
            ready: true,
            lastError: null
        });
        return window.titanClient;
    } catch (error) {
        titanSetSupabaseStatus('client_error', {
            ready: false,
            lastError: titanSerializeSupabaseError(error)
        });
        console.warn('[TITAN SUPABASE] Initialisation impossible:', error);
        return null;
    }
};

window.waitForTitanSupabase = function(timeoutMs = 2500) {
    const existing = window.initTitanSupabaseClient();
    if (existing) return Promise.resolve(existing);

    return new Promise(resolve => {
        const start = Date.now();
        const timer = setInterval(() => {
            const client = window.initTitanSupabaseClient();
            if (client || Date.now() - start >= timeoutMs || window.TITAN_SUPABASE_LOAD_FAILED) {
                clearInterval(timer);
                resolve(client || null);
            }
        }, 100);
    });
};

window.titanTestSupabaseConnection = async function(options = {}) {
    const timeoutMs = Number(options.timeoutMs || 5000);
    const includeProgression = options.includeProgression !== false;
    const client = await window.waitForTitanSupabase(timeoutMs);
    if (!client || !client.auth) {
        return titanSetSupabaseStatus('client_unavailable', {
            ready: false,
            authReachable: false,
            progressionAuthority: 'unknown',
            lastError: { code: 'SUPABASE_CLIENT_UNAVAILABLE', message: 'Client Supabase indisponible.' }
        });
    }

    try {
        titanSetSupabaseStatus('checking', { ready: true, lastError: null });
        const sessionResult = await titanSupabaseTimeout(client.auth.getSession(), timeoutMs, 'Session Supabase');
        const userId = sessionResult?.data?.session?.user?.id || null;
        if (sessionResult?.error) throw sessionResult.error;

        let progressionAuthority = userId ? 'not_checked' : 'anonymous';
        if (includeProgression && userId && typeof client.rpc === 'function') {
            const snapshot = await titanSupabaseTimeout(client.rpc('titan_get_progression_snapshot'), timeoutMs, 'Snapshot progression');
            if (snapshot?.error) throw snapshot.error;
            progressionAuthority = snapshot?.data ? 'server_authoritative' : 'empty';
        }

        return titanSetSupabaseStatus(userId ? 'authenticated' : 'anonymous_ready', {
            ready: true,
            authReachable: true,
            userId,
            progressionAuthority,
            lastError: null
        });
    } catch (error) {
        return titanSetSupabaseStatus('connection_error', {
            ready: true,
            authReachable: false,
            progressionAuthority: 'unknown',
            lastError: titanSerializeSupabaseError(error)
        });
    }
};

window.initTitanSupabaseClient();

// 4. CONTENEURS DE DONNÉES (Initialisés vides pour remplissage SQL)
// Plus de données en dur ici, tout vient de loadServerData()
window.state = null;
window.lastCloudSync = 0;

window.SPORTS_CONFIG = {};       // Sera rempli par la table 'sports'
window.TALENT_PATHS = [];        // Sera rempli par la table 'talent_paths' (si existante) ou géré par l'UI
window.TALENT_TREE = {};         // Sera rempli par la table 'talents'
window.ACHIEVEMENTS_DB = [];     // Sera rempli par la table 'achievements_config'
window.SHOP_DB = [];             // Sera rempli par la table 'shop_items'

window.PURCHASE_HISTORY = [];
window.ACTIVE_CHALLENGES = [];
window.cachedNewsData = null;


