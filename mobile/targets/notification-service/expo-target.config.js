/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'notification-service',
  name: 'NotificationService',
  bundleIdentifier: '.NotificationService',
  deploymentTarget: '16.0',
  frameworks: ['CryptoKit'],
  entitlements: {
    // Uygulamayla aynı App Group: Keychain'deki anahtar + inbox klasörü paylaşılır.
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
