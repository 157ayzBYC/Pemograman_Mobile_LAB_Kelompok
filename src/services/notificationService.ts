import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { Alert, Platform } from "react-native";

export type NotificationPayloadData = {
  screen?: string;
  orderId?: string;
  discountCode?: string;
};

export type TargetRole = "client" | "admin";

export type RoleTokenMap = Partial<Record<TargetRole, string>>;

export type CustomScheduleOptions = {
  title: string;
  body: string;
  hour: number;
  minute: number;
  repeats?: boolean;
  data?: NotificationPayloadData;
};

export type DateScheduleOptions = {
  title: string;
  body: string;
  targetDate: Date;
  data?: NotificationPayloadData;
};

export type ExpoPushSendResult = {
  ok: boolean;
  status?: string;
  id?: string;
  message?: string;
};

const ALLOWED_ROUTES = new Set([
  "/",
  "/push",
  "/client-home",
  "/admin-home",
  "/client-room",
  "/document",
  "/chat-voice",
  "/atk",
  "/explore",
]);

const ANDROID_DEFAULT_CHANNEL_ID = "default";
const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

/**
 * Mengatur perilaku notifikasi saat aplikasi berada di foreground.
 * Panggil sekali di level modul pada root layout (`_layout.tsx`).
 */
export function configureForegroundHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Memicu notifikasi lokal instan (trigger: null).
 */
export async function scheduleInstantNotification(
  title = "Notifikasi Instan",
  body = "Pemberitahuan lokal langsung dari aplikasi Fotocopy.",
  data: NotificationPayloadData = { screen: "/push" },
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: null,
  });
}

/**
 * Menjadwalkan notifikasi lokal tertunda (TIME_INTERVAL) dan mengembalikan ID-nya.
 */
export async function scheduleDelayedOrderAlert(
  orderId = "ORD-771",
  seconds = 5,
): Promise<string> {
  const safeSeconds = Math.max(1, Math.floor(seconds));

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Update Pesanan Fotocopy",
      body: `Pesanan ${orderId} dijadwalkan untuk dicek dalam ${safeSeconds} detik.`,
      sound: true,
      data: {
        screen: "/client-room",
        orderId,
      } satisfies NotificationPayloadData,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: safeSeconds,
      repeats: false,
    },
  });
}

/**
 * Codelab 1: Pengingat harian berulang pada jam & menit tertentu.
 */
export async function scheduleDailyLunchReminder(
  hour = 12,
  minute = 0,
): Promise<string> {
  return scheduleCustomTimeReminder({
    title: "Lunchtime Operative!",
    body: "Cek antrean cetak & promo makan siang hari ini.",
    hour,
    minute,
    repeats: true,
    data: {
      screen: "/push",
      discountCode: "EATGOOD99",
    },
  });
}

/**
 * Menjadwalkan notifikasi harian dengan konten & rute kustom.
 */
export async function scheduleCustomTimeReminder(
  options: CustomScheduleOptions,
): Promise<string> {
  const hour = Math.min(23, Math.max(0, Math.floor(options.hour)));
  const minute = Math.min(59, Math.max(0, Math.floor(options.minute)));
  const repeats = options.repeats ?? true;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: options.title,
      body: options.body,
      sound: true,
      data: (options.data ?? {
        screen: "/push",
      }) satisfies NotificationPayloadData,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      repeats,
    },
  });
}

/**
 * Menjadwalkan notifikasi sekali jalan pada tanggal & jam spesifik.
 */
export async function scheduleAtSpecificDate(
  options: DateScheduleOptions,
): Promise<string> {
  const diffSeconds = Math.max(
    1,
    Math.floor((options.targetDate.getTime() - Date.now()) / 1000),
  );

  return Notifications.scheduleNotificationAsync({
    content: {
      title: options.title,
      body: options.body,
      sound: true,
      data: (options.data ?? {
        screen: "/push",
      }) satisfies NotificationPayloadData,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: diffSeconds,
      repeats: false,
    },
  });
}

/**
 * Menjadwalkan notifikasi berulang per interval detik (minimal 60 detik).
 */
export async function scheduleRepeatingIntervalReminder(
  seconds: number,
  title = "Pengingat Berkala",
  body = "Cek status antrean Fotocopy Online.",
  data: NotificationPayloadData = { screen: "/client-home" },
): Promise<string> {
  const safeSeconds = Math.max(60, Math.floor(seconds));

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: safeSeconds,
      repeats: true,
    },
  });
}

/**
 * Codelab 2: Membatalkan satu notifikasi terjadwal berdasarkan ID-nya saja.
 */
export async function cancelSpecificReminder(
  notificationId: string,
): Promise<void> {
  if (!notificationId) {
    Alert.alert("ID Kosong", "Belum ada ID notifikasi terjadwal yang dipilih.");
    return;
  }

  await Notifications.cancelScheduledNotificationAsync(notificationId);
  Alert.alert("Misi Dibatalkan", `Notifikasi ${notificationId} dibatalkan.`);
}

/**
 * Menghapus semua notifikasi terjadwal & membersihkan tray yang tampil.
 */
export async function clearAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
  Alert.alert("Tray Dibersihkan", "Semua pengingat terjadwal telah dihapus.");
}

/**
 * Mengambil daftar notifikasi terjadwal aktif.
 */
export async function getAllScheduledReminders() {
  return Notifications.getAllScheduledNotificationsAsync();
}

/**
 * Memastikan channel Android 8.0+ tersedia.
 */
export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(ANDROID_DEFAULT_CHANNEL_ID, {
    name: "General Tactical Notifications",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#1E293B",
    sound: "default",
  });
}

/**
 * Meminta izin notifikasi dan mengambil Expo Push Token unik perangkat fisik.
 */
export async function registerForPushNotificationsAsync(): Promise<
  string | null
> {
  await ensureAndroidNotificationChannel();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const permissionResult = await Notifications.requestPermissionsAsync();
    finalStatus = permissionResult.status;
  }

  if (finalStatus !== "granted") {
    Alert.alert(
      "Izin Ditolak",
      "Aktifkan izin notifikasi di pengaturan perangkat untuk menerima alert.",
    );
    return null;
  }

  if (!Device.isDevice) {
    Alert.alert(
      "Perangkat Fisik Diperlukan",
      "Notifikasi lokal bisa diuji, tetapi Expo Push Token jarak jauh memerlukan HP fisik.",
    );
    return null;
  }

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    return tokenData.data;
  } catch (error) {
    console.error("Gagal mengambil Expo Push Token:", error);
    Alert.alert(
      "Gagal Ambil Token",
      "Pastikan projectId EAS valid dan koneksi internet aktif.",
    );
    return null;
  }
}

export function isValidExpoPushToken(token: string): boolean {
  const trimmed = token.trim();
  return (
    trimmed.startsWith("ExponentPushToken[") ||
    trimmed.startsWith("ExpoPushToken[")
  );
}

/**
 * Mengirim push notification jarak jauh ke Expo Push Token spesifik.
 */
export async function sendExpoPushToToken(params: {
  token: string;
  title: string;
  body: string;
  data?: NotificationPayloadData;
}): Promise<ExpoPushSendResult> {
  const token = params.token.trim();
  if (!isValidExpoPushToken(token)) {
    return {
      ok: false,
      message:
        "Format token harus ExponentPushToken[...] atau ExpoPushToken[...].",
    };
  }

  const payload = {
    to: token,
    title: params.title.trim() || "Notifikasi Fotocopy",
    body: params.body.trim() || "Ada pembaruan status pesanan.",
    sound: "default",
    channelId: ANDROID_DEFAULT_CHANNEL_ID,
    data: (params.data ?? { screen: "/" }) satisfies NotificationPayloadData,
  };

  try {
    const response = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const json = await response.json();
    const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;

    if (!response.ok || ticket?.status === "error") {
      return {
        ok: false,
        status: ticket?.status ?? "error",
        message:
          ticket?.message ??
          json?.errors?.[0]?.message ??
          `HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      status: ticket?.status ?? "ok",
      id: ticket?.id,
    };
  } catch (error) {
    console.error("Gagal mengirim Expo Push:", error);
    return {
      ok: false,
      message: "Koneksi gagal saat menghubungi Expo Push Service.",
    };
  }
}

/**
 * Mengirim push notification berdasarkan peran (`client` atau `admin`) dari peta token.
 * Default rute jatuh ke `/client-room` untuk client dan `/admin-home` untuk admin.
 */
export async function sendRoleNotification(params: {
  role: TargetRole;
  tokensByRole: RoleTokenMap;
  title?: string;
  body?: string;
  orderId?: string;
  screen?: string;
}): Promise<ExpoPushSendResult> {
  const targetToken = params.tokensByRole[params.role]?.trim() ?? "";
  if (!targetToken) {
    return {
      ok: false,
      message: `Token ${params.role.toUpperCase()} belum diisi.`,
    };
  }

  const defaultScreen =
    params.role === "admin" ? "/admin-home" : "/client-room";
  const defaultTitle =
    params.role === "admin" ? "Order Baru Masuk" : "Update Pesanan Fotocopy";
  const defaultBody =
    params.role === "admin"
      ? `Ada dokumen/pesan baru untuk ${params.orderId ?? "ORD-771"}.`
      : `Pesanan ${params.orderId ?? "ORD-771"} sudah diperbarui.`;

  return sendExpoPushToToken({
    token: targetToken,
    title: params.title ?? defaultTitle,
    body: params.body ?? defaultBody,
    data: {
      screen: params.screen ?? defaultScreen,
      orderId: params.orderId,
    },
  });
}

/**
 * Codelab 3: Dispatcher rute berdasarkan payload `data.screen`.
 * Fallback ke `/` jika payload kosong atau rute tidak terdaftar.
 */
export function routeToMissionScreen(rawData: unknown): void {
  const payload = (rawData ?? {}) as NotificationPayloadData;
  const candidate =
    typeof payload.screen === "string" ? payload.screen.trim() : "";

  const targetRoute =
    candidate && ALLOWED_ROUTES.has(candidate) ? candidate : "/";

  router.push(targetRoute as never);
}
