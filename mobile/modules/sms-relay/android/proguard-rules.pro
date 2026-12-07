# Release (R8) derlemelerinde uygulamaya otomatik eklenir (consumerProguardFiles).

# WorkManager, Room veritabanını yansıma ile oluşturur; kurucusu silinirse uygulama açılışta çöker
# (NoSuchMethodException: androidx.work.impl.WorkDatabase_Impl.<init>).
-keep class * extends androidx.room.RoomDatabase { <init>(); }

# Bildirim tetikleyicisi Intent/Parcel üzerinden taşınır; CREATOR yansıma ile okunur.
-keep class expo.modules.smsrelay.RelayNotificationTrigger {
  public static final ** CREATOR;
}

# RelayWorker da WorkManager tarafından sınıf adıyla, yansıma ile oluşturulur.
-keep class expo.modules.smsrelay.RelayWorker {
  <init>(android.content.Context, androidx.work.WorkerParameters);
}
