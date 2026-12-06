/* global __dirname */
const fs = require('fs');
const path = require('path');

// Android alıcının push token alabilmesi için FCM yapılandırması gerekir.
// Yerel derlemede mobile/google-services.json kullanılır; EAS'te GOOGLE_SERVICES_JSON
// adlı "file" türü ortam değişkeni verilebilir. Dosya yoksa (yalnızca gönderici
// olarak kullanılan derleme) yapılandırma eklenmez, derleme bozulmaz.
const localFile = path.join(__dirname, 'google-services.json');
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ??
  (fs.existsSync(localFile) ? './google-services.json' : undefined);

module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(googleServicesFile ? { googleServicesFile } : {}),
  },
});
