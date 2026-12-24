// The PostHog Nuxt plugin skips initialisation when the client is already loaded.
export default { __loaded: true, captureException() {} };
