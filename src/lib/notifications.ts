
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

// Mengatur tampilan notifikasi ketika aplikasi sedang terbuka
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Membuat channel notifikasi Android
export async function configureNotifications() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(
    "chat-notifications",
    {
      name: "Notifikasi Fotocopy Online",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    }
  );
}

// Meminta izin notifikasi
async function requestNotificationPermission() {
  const currentPermission =
    await Notifications.getPermissionsAsync();

  if (currentPermission.status === "granted") {
    return true;
  }

  const permission =
    await Notifications.requestPermissionsAsync();

  return permission.status === "granted";
}

// Mengirim Local Notification langsung
export async function sendLocalNotification(
  title: string,
  body: string,
  data: Record<string, unknown> = {
    screen: "/notification",
  }
) {
  await configureNotifications();

  const granted = await requestNotificationPermission();

  if (!granted) {
    throw new Error(
      "Izin notifikasi belum diberikan."
    );
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data,
      sound: "default",
    },
    trigger: null,
  });
}

// Menjadwalkan notifikasi 5 detik
export async function scheduleNotification() {
  await configureNotifications();

  const granted = await requestNotificationPermission();

  if (!granted) {
    throw new Error(
      "Izin notifikasi belum diberikan."
    );
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat Fotocopy Online",
      body: "Ini adalah notifikasi terjadwal Modul 6.",
      data: {
        screen: "/notification",
      },
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: "chat-notifications",
    },
  });
}

// Membatalkan semua notifikasi terjadwal
export async function cancelScheduledNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// Register Push Token
// Expo Go Android tidak mendukung remote push notification.
export async function registerForPushNotifications(): Promise<string> {
  throw new Error(
    "Remote Push Notification tidak tersedia di Expo Go Android. Gunakan Development Build untuk menguji fitur ini."
  );
}
