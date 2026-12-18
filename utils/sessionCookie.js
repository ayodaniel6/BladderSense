const SESSION_COOKIE_NAME = "bladdersense_session";

// The frontend reaches the API through a same-origin Netlify proxy, so
// the cookie is first-party and SameSite=Lax is enough. No Domain
// attribute is set on purpose: a host-only cookie lets the proxy
// re-attribute it to the site's own domain, whereas pinning it to the
// Heroku host makes iOS browsers drop it.
const baseCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
});

const setSessionCookie = (res, sessionId, expiresAt) => {
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...baseCookieOptions(),
        expires: expiresAt
    });
};

// Must use the same attributes as when the cookie was set, or some
// browsers keep the old cookie.
const clearSessionCookie = (res) => {
    res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions());
};

// The native app can't rely on the OS cookie jar to keep the session
// across restarts, so it stores the session id itself and sends it as
// "Authorization: Bearer <id>". The cookie (web) is checked first.
const getSessionId = (req) => {
    const fromCookie = req.cookies && req.cookies[SESSION_COOKIE_NAME];
    if (fromCookie) return fromCookie;

    const header = req.get("authorization") || "";
    const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
    return match ? match[1] : null;
};

// Only the native app asks for the session id in the login response;
// the web app keeps relying on the HTTP-only cookie alone.
const isMobileClient = (req) =>
    (req.get("x-client") || "").toLowerCase() === "mobile";

module.exports = {
    SESSION_COOKIE_NAME,
    getSessionId,
    isMobileClient,
    setSessionCookie,
    clearSessionCookie
};
