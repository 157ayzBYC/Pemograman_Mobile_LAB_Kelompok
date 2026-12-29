import Constants from "expo-constants";
import * as Device from "expo-device";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import {
  EXPO_GO_ANDROID_PUSH_MESSAGE,
  isExpoGoAndroid,
} from "../utils/notifications";

const CHANNEL_ID = "pesanan-fotocopy-v2";

export interface NotificationResult {
  token: string | null;
  status: string;
}

type NotificationScreen =
  | "/"
  | "/client-home"
  | "/admin-home"
  | "/notif-test";

export async function registerForPushNotificationsAsync(): Promise<NotificationResult> {
  if (Platform.OS === "web") {
    return { token: null, status: "Push notif belum support di web nih" };
  }

  if (isExpoGoAndroid) {
    return { token: null, status: EXPO_GO_ANDROID_PUSH_MESSAGE };
  }

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Pesanan Fotocopy",
        importance: AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#38bdf8",
        enableVibrate: true,
        sound: "default",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Unable to set the order notification channel:", error);
      return {
        token: null,
        status: `Gagal menyiapkan channel notifikasi: ${message}`,
      };
    }
  }

  if (!Device.isDevice) {
    return {
      token: null,
      status: "Pake HP asli ya biar ExponentPushToken-nya keluar",
    };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return {
      token: null,
      status: "Izin notifnya ditolak, aktifin dulu di setting ya",
    };
  }

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;
    if (!projectId) {
      throw new Error("Project ID Expo tidak ditemukan di konfigurasi.");
    }

    const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: pushToken.data, status: "Aman, izin notif udah aktif!" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { token: null, status: `Waduh, gagal ambil token: ${message}` };
  }
}

export async function sendLocalOrderNotification(
  title: string,
  body: string,
  screen: NotificationScreen = "/client-home",
  delaySeconds = 0,
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: { screen },
    },
    trigger:
      delaySeconds > 0
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: delaySeconds,
            channelId: CHANNEL_ID,
          }
        : null,
  });
}

export function scheduleDailyOrderNotification(
  title: string,
  body: string,
  screen: NotificationScreen = "/client-home",
  hour = 8,
  minute = 0,
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: { screen },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
}

export function cancelScheduledOrderNotification(
  identifier: string,
): Promise<void> {
  return Notifications.cancelScheduledNotificationAsync(identifier);
}

export function cancelAllScheduledOrderNotifications(): Promise<void> {
  return Notifications.cancelAllScheduledNotificationsAsync();
}
