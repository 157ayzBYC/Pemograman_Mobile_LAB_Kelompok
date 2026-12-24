import * as Clipboard from "expo-clipboard";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  cancelSpecificReminder,
  clearAllReminders,
  getAllScheduledReminders,
  registerForPushNotificationsAsync,
  RoleTokenMap,
  scheduleAtSpecificDate,
  scheduleCustomTimeReminder,
  scheduleDelayedOrderAlert,
  scheduleInstantNotification,
  scheduleRepeatingIntervalReminder,
  sendRoleNotification,
  TargetRole,
} from "../services/notificationService";

const ROUTES = ["/client-room", "/admin-home", "/push", "/"] as const;

export default function PushScreen() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<string>("unknown");
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const [scheduledCount, setScheduledCount] = useState<number>(0);
  const [loadingToken, setLoadingToken] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<boolean>(false);

  // Token per peran (untuk demo 1 HP bisa isi token yang sama)
  const [clientToken, setClientToken] = useState<string>("");
  const [adminToken, setAdminToken] = useState<string>("");
  const [orderIdInput, setOrderIdInput] = useState<string>("ORD-771");

  // Jadwal kustom
  const [customTitle, setCustomTitle] = useState("Pengingat Fotocopy");
  const [customBody, setCustomBody] = useState(
    "Cek antrean cetak & status pesanan.",
  );
  const [targetRoute, setTargetRoute] = useState<string>("/client-room");
  const [hourInput, setHourInput] = useState("12");
  const [minuteInput, setMinuteInput] = useState("0");
  const [delaySecInput, setDelaySecInput] = useState("5");
  const [intervalSecInput, setIntervalSecInput] = useState("60");

  const refreshMeta = useCallback(async () => {
    const perms = await Notifications.getPermissionsAsync();
    setPermissionStatus(perms.status);

    const scheduled = await getAllScheduledReminders();
    setScheduledCount(scheduled.length);
  }, []);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta]);

  const handleRegisterToken = async () => {
    setLoadingToken(true);
    try {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        setExpoPushToken(token);
      }
    } finally {
      setLoadingToken(false);
      await refreshMeta();
    }
  };

  const handleCopyToken = async () => {
    if (!expoPushToken) {
      Alert.alert("Token Kosong", "Ambil Expo Push Token terlebih dahulu.");
      return;
    }
    await Clipboard.setStringAsync(expoPushToken);
    Alert.alert("Tersalin", "Expo Push Token sudah disalin ke clipboard.");
  };

  const handleSendToRole = async (role: TargetRole) => {
    const tokensByRole: RoleTokenMap = {
      client: clientToken.trim() || undefined,
      admin: adminToken.trim() || undefined,
    };

    setBusyAction(true);
    try {
      const res = await sendRoleNotification({
        role,
        tokensByRole,
        orderId: orderIdInput.trim() || "ORD-771",
        title: role === "client" ? "Pesanan Siap Diambil" : "Order Baru Masuk",
        body:
          role === "client"
            ? `Pesanan ${orderIdInput.trim() || "ORD-771"} sudah selesai dicetak.`
            : `Ada dokumen baru untuk ${orderIdInput.trim() || "ORD-771"}.`,
        screen: role === "client" ? "/client-room" : "/admin-home",
      });

      if (!res.ok) {
        Alert.alert("Gagal Kirim Push", res.message ?? "Terjadi kesalahan.");
        return;
      }

      Alert.alert(
        "Push Terkirim",
        `Terkirim ke ${role.toUpperCase()}${res.id ? `\nTicket: ${res.id}` : ""}`,
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleScheduleDaily = async () => {
    const hour = Number(hourInput);
    const minute = Number(minuteInput);

    if (
      Number.isNaN(hour) ||
      Number.isNaN(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      Alert.alert("Waktu tidak valid", "Jam 0–23 dan menit 0–59.");
      return;
    }

    setBusyAction(true);
    try {
      const id = await scheduleCustomTimeReminder({
        title: customTitle.trim() || "Pengingat Harian",
        body: customBody.trim() || "Cek status pesanan Fotocopy Online.",
        hour,
        minute,
        repeats: true,
        data: { screen: targetRoute },
      });
      setLastScheduledId(id);
      const jamFmt = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      Alert.alert(
        "Jadwal Harian Aktif",
        `Tiap hari pukul ${jamFmt}\nID: ${id}`,
      );
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  const handleScheduleOnce = async () => {
    const sec = Number(delaySecInput);
    if (Number.isNaN(sec) || sec < 1) {
      Alert.alert("Detik tidak valid", "Masukkan minimal 1 detik.");
      return;
    }

    setBusyAction(true);
    try {
      const id = await scheduleAtSpecificDate({
        title: customTitle.trim() || "Jadwal Sekali Jalan",
        body: customBody.trim() || `Buka ${targetRoute}`,
        targetDate: new Date(Date.now() + sec * 1000),
        data: { screen: targetRoute },
      });
      setLastScheduledId(id);
      Alert.alert(
        "Jadwal Sekali Aktif",
        `Muncul ~${sec} detik lagi.\nID: ${id}`,
      );
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  const handleScheduleInterval = async () => {
    const sec = Number(intervalSecInput);
    if (Number.isNaN(sec) || sec < 60) {
      Alert.alert("Minimal 60 detik", "Interval berulang minimal 60 detik.");
      return;
    }

    setBusyAction(true);
    try {
      const id = await scheduleRepeatingIntervalReminder(
        sec,
        customTitle.trim() || "Pengingat Berkala",
        customBody.trim() || "Cek antrean cetak aktif.",
        { screen: targetRoute },
      );
      setLastScheduledId(id);
      Alert.alert("Jadwal Berkala Aktif", `Tiap ${sec} detik.\nID: ${id}`);
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  const handleInstant = async () => {
    setBusyAction(true);
    try {
      await scheduleInstantNotification(
        "Tes Lokal Instan",
        "Notifikasi muncul langsung dari layar Push.",
        { screen: targetRoute },
      );
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  const handleSchedule5s = async () => {
    setBusyAction(true);
    try {
      const id = await scheduleDelayedOrderAlert(
        orderIdInput.trim() || "ORD-771",
        5,
      );
      setLastScheduledId(id);
      Alert.alert("Terjadwal", `Notifikasi 5 detik dibuat.\nID: ${id}`);
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  const handleCancelSpecific = async () => {
    if (!lastScheduledId) {
      Alert.alert("Tidak Ada ID", "Jadwalkan notifikasi dulu.");
      return;
    }
    setBusyAction(true);
    try {
      await cancelSpecificReminder(lastScheduledId);
      setLastScheduledId(null);
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  const handleClearAll = async () => {
    setBusyAction(true);
    try {
      await clearAllReminders();
      setLastScheduledId(null);
    } finally {
      setBusyAction(false);
      await refreshMeta();
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Push & Local Notifications</Text>
      <Text style={styles.meta}>
        {Device.isDevice ? "HP Fisik" : "Emulator"} • Izin: {permissionStatus} •
        Terjadwal: {scheduledCount}
      </Text>

      {/* 1. Token Perangkat */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>1. Token Perangkat Ini</Text>
        <Text style={styles.tokenBox} selectable>
          {expoPushToken ?? "Belum terdaftar"}
        </Text>
        <View style={styles.row}>
          <Pressable
            style={[
              styles.button,
              styles.flex1,
              loadingToken && styles.disabled,
            ]}
            onPress={handleRegisterToken}
            disabled={loadingToken}
          >
            {loadingToken ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Ambil Token</Text>
            )}
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={handleCopyToken}>
            <Text style={styles.secondaryText}>Salin</Text>
          </Pressable>
        </View>
      </View>

      {/* 2. Kirim ke Client / Admin */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>2. Kirim Push ke Client / Admin</Text>

        <Text style={styles.fieldLabel}>TOKEN CLIENT</Text>
        <TextInput
          style={styles.input}
          placeholder="ExponentPushToken[...]"
          value={clientToken}
          onChangeText={setClientToken}
          autoCapitalize="none"
        />

        <Text style={styles.fieldLabel}>TOKEN ADMIN</Text>
        <TextInput
          style={styles.input}
          placeholder="ExponentPushToken[...]"
          value={adminToken}
          onChangeText={setAdminToken}
          autoCapitalize="none"
        />

        <Text style={styles.fieldLabel}>ID PESANAN</Text>
        <TextInput
          style={styles.input}
          placeholder="ORD-771"
          value={orderIdInput}
          onChangeText={setOrderIdInput}
        />

        <View style={styles.row}>
          <Pressable
            style={[styles.button, styles.flex1, busyAction && styles.disabled]}
            onPress={() => handleSendToRole("client")}
            disabled={busyAction}
          >
            <Text style={styles.buttonText}>Kirim ke Client</Text>
          </Pressable>
          <Pressable
            style={[styles.button, styles.flex1, busyAction && styles.disabled]}
            onPress={() => handleSendToRole("admin")}
            disabled={busyAction}
          >
            <Text style={styles.buttonText}>Kirim ke Admin</Text>
          </Pressable>
        </View>
      </View>

      {/* 3. Jadwal Kustom */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>3. Jadwal Kustom</Text>

        <Text style={styles.fieldLabel}>JUDUL & PESAN</Text>
        <TextInput
          style={styles.input}
          placeholder="Judul notifikasi"
          value={customTitle}
          onChangeText={setCustomTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Isi pesan notifikasi"
          value={customBody}
          onChangeText={setCustomBody}
        />

        <Text style={styles.fieldLabel}>TUJUAN SAAT DIKETUK</Text>
        <View style={styles.chips}>
          {ROUTES.map((route) => {
            const active = targetRoute === route;
            return (
              <Pressable
                key={route}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setTargetRoute(route)}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {route}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.divider} />

        <View style={styles.row}>
          <View style={styles.flex1}>
            <Text style={styles.fieldLabel}>JAM (0–23)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={hourInput}
              onChangeText={setHourInput}
              maxLength={2}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.fieldLabel}>MENIT (0–59)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={minuteInput}
              onChangeText={setMinuteInput}
              maxLength={2}
            />
          </View>
        </View>
        <Pressable
          style={[styles.button, busyAction && styles.disabled]}
          onPress={handleScheduleDaily}
          disabled={busyAction}
        >
          <Text style={styles.buttonText}>Simpan Harian (Jam:Menit)</Text>
        </Pressable>

        <View style={styles.divider} />

        <View style={styles.rowEnd}>
          <View style={styles.flex1}>
            <Text style={styles.fieldLabel}>SEKALI JALAN (DETIK)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={delaySecInput}
              onChangeText={setDelaySecInput}
            />
          </View>
          <Pressable
            style={[styles.button, busyAction && styles.disabled]}
            onPress={handleScheduleOnce}
            disabled={busyAction}
          >
            <Text style={styles.buttonText}>Jadwalkan</Text>
          </Pressable>
        </View>

        <View style={styles.rowEnd}>
          <View style={styles.flex1}>
            <Text style={styles.fieldLabel}>BERULANG (DETIK, MIN 60)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={intervalSecInput}
              onChangeText={setIntervalSecInput}
            />
          </View>
          <Pressable
            style={[styles.button, busyAction && styles.disabled]}
            onPress={handleScheduleInterval}
            disabled={busyAction}
          >
            <Text style={styles.buttonText}>Mulai Loop</Text>
          </Pressable>
        </View>
      </View>

      {/* 4. Tes Cepat & Batal */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>4. Tes Cepat & Kontrol</Text>
        <Text style={styles.meta}>ID Terakhir: {lastScheduledId ?? "-"}</Text>

        <View style={styles.row}>
          <Pressable
            style={[styles.button, styles.flex1, busyAction && styles.disabled]}
            onPress={handleInstant}
            disabled={busyAction}
          >
            <Text style={styles.buttonText}>Instan</Text>
          </Pressable>
          <Pressable
            style={[styles.button, styles.flex1, busyAction && styles.disabled]}
            onPress={handleSchedule5s}
            disabled={busyAction}
          >
            <Text style={styles.buttonText}>5 Detik</Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles.dangerButton, busyAction && styles.disabled]}
          onPress={handleCancelSpecific}
          disabled={busyAction}
        >
          <Text style={styles.buttonText}>Batalkan ID Terakhir Saja</Text>
        </Pressable>

        <Pressable
          style={[styles.secondaryButton, busyAction && styles.disabled]}
          onPress={handleClearAll}
          disabled={busyAction}
        >
          <Text style={styles.secondaryText}>Bersihkan Semua & Tray</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
    backgroundColor: "#F8FAFC",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
  },
  meta: {
    fontSize: 12,
    color: "#475569",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
    marginBottom: 4,
  },
  tokenBox: {
    fontSize: 12,
    color: "#1E293B",
    backgroundColor: "#F1F5F9",
    padding: 10,
    borderRadius: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  chipActive: {
    backgroundColor: "#0F172A",
    borderColor: "#0F172A",
  },
  chipText: {
    fontSize: 12,
    color: "#334155",
    fontWeight: "600",
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 2,
  },
  flex1: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  rowEnd: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-end",
  },
  button: {
    backgroundColor: "#0F172A",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  dangerButton: {
    backgroundColor: "#B91C1C",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  secondaryButton: {
    backgroundColor: "#E2E8F0",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
  secondaryText: {
    color: "#0F172A",
    fontWeight: "600",
    fontSize: 13,
  },
  disabled: {
    opacity: 0.6,
  },
});
