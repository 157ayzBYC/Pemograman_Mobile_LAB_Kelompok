import Constants from "expo-constants";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export const isExpoGoAndroid =
  Platform.OS === "android" && Constants.appOwnership === "expo";

export const LOCAL_NOTIFICATION_CHANNEL_ID = "printease-messages";

export type NotificationScreen =
  | "/"
  | "/client-home"
  | "/admin-home"
  | "/client-room"
  | "/notif-test";

export type NotificationTab = "dokumen" | "atk" | "chat";
export type NotificationTargetRole = "Client" | "Admin";

export interface NotificationPayload {
  screen: NotificationScreen;
  targetRole?: NotificationTargetRole;
  clientId?: string;
  tab?: NotificationTab;
  adminName?: string;
}

export const EXPO_GO_ANDROID_PUSH_MESSAGE =
  "Remote Expo Push Token di Android hanya bisa diuji di development build atau APK hasil EAS Build. Notifikasi lokal tetap bisa diuji di Expo Go.";

// Mengatur tampilan notifikasi ketika aplikasi sedang terbuka
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

// Menyiapkan izin & channel Android untuk notifikasi lokal
export async function ensureLocalNotificationPermissionsAsync(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync(
        LOCAL_NOTIFICATION_CHANNEL_ID,
        {
          name: "Pesan & Pesanan",
          importance: AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          enableVibrate: true,
          sound: "default",
        },
      );
    } catch (error) {
      console.error("Unable to set the notification channel:", error);
    }
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  const finalStatus =
    existingStatus === "granted"
      ? existingStatus
      : (await Notifications.requestPermissionsAsync()).status;

  return finalStatus === "granted";
}

// Mendaftarkan perangkat untuk menerima push notification
export async function registerForPushNotificationsAsync(): Promise<
  string | null
> {
  if (Platform.OS === "web") {
    console.warn("Push notifications are not supported on web.");
    return null;
  }

  if (isExpoGoAndroid) {
    console.info(EXPO_GO_ANDROID_PUSH_MESSAGE);
    return null;
  }

  // Membuat notification channel untuk Android
  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: AndroidImportance.MAX,
      });
    } catch (error) {
      console.error("Unable to set the default notification channel:", error);
      throw new Error(
        `Unable to set the default notification channel: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  // Memeriksa izin notifikasi
  const { status: existingStatus } = await Notifications.getPermissionsAsync();

  const finalStatus =
    existingStatus === "granted"
      ? existingStatus
      : (await Notifications.requestPermissionsAsync()).status;

  if (finalStatus !== "granted") {
    console.warn("Notification permission was not granted.");
    return null;
  }

  // Mengambil EAS Project ID
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    throw new Error("Expo EAS project ID was not found.");
  }

  // Mengambil Expo Push Token
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

  console.log("Expo Push Token:", token);

  return token;
}

// Mengirim notifikasi lokal untuk pengujian
export async function sendLocalTestNotification(): Promise<string> {
  await ensureLocalNotificationPermissionsAsync();

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "PrintEase Studio",
      body: "Ini adalah tes notifikasi lokal.",
      sound: true,
      priority: Notifications.AndroidNotificationPriority.MAX,
      data: {
        screen: "/client-home",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      ...(Platform.OS === "android"
        ? { channelId: LOCAL_NOTIFICATION_CHANNEL_ID }
        : {}),
    },
  });
}

// Mengirim notifikasi lokal dari aplikasi
export async function sendAppNotification(
  title: string,
  body: string,
  target: NotificationScreen | NotificationPayload = "/client-home",
): Promise<void> {
  if (Platform.OS === "web") return;

  const granted = await ensureLocalNotificationPermissionsAsync();
  if (!granted) {
    console.warn("Notification permission was not granted.");
    return;
  }

  const data: NotificationPayload =
    typeof target === "string" ? { screen: target } : target;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: {
          screen: data.screen,
          ...(data.targetRole ? { targetRole: data.targetRole } : {}),
          ...(data.clientId ? { clientId: data.clientId } : {}),
          ...(data.tab ? { tab: data.tab } : {}),
          ...(data.adminName ? { adminName: data.adminName } : {}),
        },
      },
      trigger:
        Platform.OS === "android"
          ? { channelId: LOCAL_NOTIFICATION_CHANNEL_ID }
          : null,
    });
  } catch (error) {
    console.error("Failed to schedule local app notification:", error);
  }
}
