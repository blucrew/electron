const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

// generates the random token that only the driver of a session will
// possess and will be used to authenticate their requests.  From crypto, not
// Math.random: Math.random's outputs can be predicted from earlier ones.

function generateToken() {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 16; i++) {
        text += possible.charAt(crypto.randomInt(possible.length));
    }
    return text;
}

function generateAutomatedSessId() {
    let text = 'AUTO';
    const possible = '0123456789';
    for (let i = 0; i < 6; i++) {
        text += possible.charAt(crypto.randomInt(possible.length));
    }
    return text;
}

function validSessId(sessId) {
    return sessId.match(/^[a-z0-9_-]{10}$/i);
}

function logger(...args) {
    args[0] = `[%s] ${args[0]}`;
    args.splice(1, 0, (new Date()).toLocaleString());
    console.log(...args);
}

// A path from the config, relative to the app's folder (the one holding config.js) rather
// than the folder it was started from: started elsewhere, it served no page scripts and
// opened a new, empty database there. An absolute path is kept as it is.
function appPath(p) {
    return path.resolve(__dirname, '..', p);
}

// Express's trust proxy default: the reverse proxy on the same machine and the private
// networks Docker and most hosts put it on. A connection from anywhere else is a visitor
// writing x-forwarded-for themselves, so it is not believed.
const DEFAULT_TRUST_PROXY = 'loopback, uniquelocal';

// The trust proxy setting from config.security, keeping an explicit false or 0
// (trust nothing) and falling back to the default when it is unset.
// A blank string counts as unset: Express cannot compile one and throws at startup.
function trustProxySetting(security) {
    const trustProxy = security?.trustProxy;
    const unset = trustProxy === undefined || trustProxy === null ||
        (typeof trustProxy === 'string' && trustProxy.trim() === '');
    return unset ? DEFAULT_TRUST_PROXY : trustProxy;
}

// The bundled images moved to public/img/, but a config.js from before then still says
// bottleImage: 'bottle.png'. Look for a configured name where it says first, then under
// img/, and leave it untouched when neither exists.
function resolveBottleImage(configured, publicDir) {
    const value = configured === undefined || configured === null ? '' : String(configured).replace(/^\/+/, '');
    if (!value) {
        return {
            path: 'img/bottle.png',
            moved: false,
            found: fs.existsSync(path.join(publicDir, 'img', 'bottle.png')),
        };
    }
    if (fs.existsSync(path.join(publicDir, value))) {
        return { path: value, moved: false, found: true };
    }
    if (fs.existsSync(path.join(publicDir, 'img', value))) {
        return { path: `img/${value}`, moved: true, found: true };
    }
    return { path: value, moved: false, found: false };
}

const RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;

// Make an arbitrary string safe to use as a single filename component.
//
// driverName and driverComments are free text typed by whoever is driving, so
// this has to be strict: anything that could escape the directory, break a
// filesystem, or produce a hidden file is stripped.  Returns '' when nothing
// usable survives, so callers can fall back to the session id.
function sanitiseFileName(value, maxLength = 80) {
    if (typeof value !== 'string') return '';
    let out = value
        // eslint-disable-next-line no-control-regex
        .replace(/[\x00-\x1F\x7F]/g, '') // control characters, including NUL
        .replace(/[/\\]/g, ' ') // path separators
        .replace(/[<>:"|?*]/g, '') // illegal on Windows
        .replace(/\.{2,}/g, '.') // no ".." traversal
        .replace(/\s+/g, ' ') // collapse whitespace
        .trim()
        .replace(/^[.\s]+/, '') // no leading dot (hidden files)
        .replace(/[.\s]+$/, ''); // Windows drops trailing dot/space

    if (out.length > maxLength) out = out.slice(0, maxLength).trim();
    if (RESERVED_NAMES.test(out)) out = `${out} session`;
    return out;
}

function possessive(name) {
    return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

// Build the filename (without extension) for a saved session script.
//
//   name + info  ->  "Sir Thorn's Sunday Drive 202"
//   name only    ->  "Sir Thorn's (rn44us3nj5)"
//   info only    ->  "rn44us3nj5 - Sunday Drive 202"
//   neither      ->  "rn44us3nj5"
//
// driverName defaults to 'Anonymous' on every new session, so that value is
// treated as "not set" rather than used as a real name.
function sessionFileBase(sessId, flags = {}) {
    const rawName = flags.driverName === 'Anonymous' ? '' : flags.driverName;
    const name = sanitiseFileName(rawName, 40);
    const info = sanitiseFileName(flags.driverComments, 80);

    let base;
    if (name && info) {
        base = `${possessive(name)} ${info}`;
    } else if (name) {
        base = `${possessive(name)} (${sessId})`;
    } else if (info) {
        base = `${sessId} - ${info}`;
    } else {
        base = sessId;
    }

    // Re-sanitise the joined string, and fall back to the session id - which
    // validSessId() has already vetted - if nothing usable is left.
    return sanitiseFileName(base, 130) || sessId;
}

module.exports = {
    appPath,
    generateToken,
    generateAutomatedSessId,
    validSessId,
    logger,
    DEFAULT_TRUST_PROXY,
    trustProxySetting,
    resolveBottleImage,
    sanitiseFileName,
    sessionFileBase,
};
