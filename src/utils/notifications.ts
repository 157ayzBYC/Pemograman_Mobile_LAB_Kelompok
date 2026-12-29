import Constants from "expo-constants";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export const isExpoGoAndroid =
  Platform.OS === "android" && Constants.appOwnership === "expo";

export const EXPO_GO_ANDROID_PUSH_MESSAGE =
  "Remote Expo Push Token di Android hanya bisa diuji di development build atau APK hasil EAS Build. Notifikasi lokal tetap bisa diuji di Expo Go.";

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

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === "web") {
    console.warn("Push notifications are not supported on web.");
    return null;
  }

  if (isExpoGoAndroid) {
    console.info(EXPO_GO_ANDROID_PUSH_MESSAGE);
    return null;
  }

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

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  const finalStatus =
    existingStatus === "granted"
      ? existingStatus
      : (await Notifications.requestPermissionsAsync()).status;

  if (finalStatus !== "granted") {
    console.warn("Notification permission was not granted.");
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error("Expo EAS project ID was not found.");
  }

  const token = (
    await Notifications.getExpoPushTokenAsync({ projectId })
  ).data;
  console.log("Expo Push Token:", token);
  return token;
}

export function sendLocalTestNotification(): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: "PrintEase Studio",
      body: "Ini adalah tes notifikasi lokal.",
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
    },
  });
}

export async function sendAppNotification(
  title: string,
  body: string,
): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null,
    });
  } catch (error) {
    console.error("Failed to schedule local app notification:", error);
  }
}
