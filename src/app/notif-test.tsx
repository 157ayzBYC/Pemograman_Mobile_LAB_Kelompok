import { useEffect, useState } from "react";
import * as Clipboard from "expo-clipboard";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  cancelAllScheduledOrderNotifications,
  cancelScheduledOrderNotification,
  registerForPushNotificationsAsync,
  scheduleDailyOrderNotification,
  sendLocalOrderNotification,
} from "../lib/notificationService";

export default function NotifTestScreen() {
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState("Lagi cek izin notif...");
  const [loading, setLoading] = useState(true);
  const [scheduledId, setScheduledId] = useState<string | null>(null);

  const loadToken = async () => {
    setLoading(true);
    setStatus("Lagi cek izin notif...");
    try {
      const res = await registerForPushNotificationsAsync();
      setToken(res.token);
      setStatus(res.status);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setToken(null);
      setStatus(`Gagal memeriksa token: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isActive = true;
    registerForPushNotificationsAsync()
      .then((res) => {
        if (!isActive) return;
        setToken(res.token);
        setStatus(res.status);
      })
      .catch((error) => {
        if (!isActive) return;
        const message = error instanceof Error ? error.message : String(error);
        setToken(null);
        setStatus(`Gagal memeriksa token: ${message}`);
      })
      .finally(() => {
        if (isActive) setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  const handleInstant = async () => {
    try {
      await sendLocalOrderNotification(
        "Pesanan Beres!",
        "Dokumen kamu udah kelar dicetak, gas ambil di kasir.",
        "/client-home",
      );
      Alert.alert("Berhasil", "Notifikasi lokal instan dikirim.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Mengirim Notifikasi", message);
    }
  };

  const handleScheduled = async () => {
    try {
      const identifier = await sendLocalOrderNotification(
        "Jangan Lupa Ambil!",
        "Hasil fotocopy kamu udah nungguin nih di toko.",
        "/client-home",
        5,
      );
      setScheduledId(identifier);
      Alert.alert(
        "Sip, udah dijadwalin!",
        "Coba minimize app-nya, notif bakal muncul dalam 5 detik.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Menjadwalkan", message);
    }
  };

  const handleDaily = async () => {
    try {
      const identifier = await scheduleDailyOrderNotification(
        "Pengingat PrintEase",
        "Cek pesanan dan dokumen kamu di PrintEase Studio.",
      );
      setScheduledId(identifier);
      Alert.alert(
        "Pengingat Harian Aktif",
        "Notifikasi akan muncul setiap hari pukul 08.00.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Menjadwalkan", message);
    }
  };

  const handleCancelScheduled = async () => {
    if (!scheduledId) {
      Alert.alert("Tidak Ada Jadwal", "Jadwalkan notifikasi terlebih dahulu.");
      return;
    }

    try {
      await cancelScheduledOrderNotification(scheduledId);
      setScheduledId(null);
      Alert.alert("Berhasil", "Notifikasi terjadwal tersebut dibatalkan.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Membatalkan", message);
    }
  };

  const handleCancelAllScheduled = async () => {
    try {
      await cancelAllScheduledOrderNotifications();
      setScheduledId(null);
      Alert.alert("Berhasil", "Semua notifikasi terjadwal dibatalkan.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Membatalkan", message);
    }
  };

  const handleCopyToken = async () => {
    if (!token) {
      Alert.alert("Token Belum Tersedia", "Periksa status izin dan token dulu.");
      return;
    }

    try {
      await Clipboard.setStringAsync(token, {
        android: { isSensitive: true },
      });
      Alert.alert(
        "Token Disalin",
        "Tempel token di https://expo.dev/notifications untuk tes push.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Menyalin Token", message);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Tes Modul 6: Notifikasi</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Status Izin</Text>
        <Text style={styles.value}>{status}</Text>

        <Text style={[styles.label, { marginTop: 12 }]}>ExponentPushToken</Text>
        <Text style={styles.token} selectable>
          {token ?? "Belum ada token nih"}
        </Text>
        <Pressable
          style={[styles.button, styles.buttonOutline]}
          onPress={handleCopyToken}
        >
          <Text style={styles.buttonText}>Salin ExponentPushToken</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.button, styles.buttonOutline]}
        onPress={() => void loadToken()}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Lagi ngecek..." : "Cek Ulang Token"}
        </Text>
      </Pressable>

      <Pressable style={styles.button} onPress={handleInstant}>
        <Text style={styles.buttonText}>Tes Notif Instan</Text>
      </Pressable>

      <Pressable
        style={[styles.button, styles.buttonSecondary]}
        onPress={handleScheduled}
      >
        <Text style={styles.buttonText}>Tes Notif 5 Detik</Text>
      </Pressable>

      <Pressable
        style={[styles.button, styles.buttonSecondary]}
        onPress={handleDaily}
      >
        <Text style={styles.buttonText}>Jadwalkan Harian (08.00)</Text>
      </Pressable>

      <Pressable
        style={[styles.button, styles.buttonOutline]}
        onPress={handleCancelScheduled}
      >
        <Text style={styles.buttonText}>Batalkan Jadwal Terakhir</Text>
      </Pressable>

      <Pressable
        style={[styles.button, styles.buttonOutline]}
        onPress={handleCancelAllScheduled}
      >
        <Text style={styles.buttonText}>Batalkan Semua Jadwal</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    gap: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#f8fafc",
  },
  card: {
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
  },
  label: {
    fontSize: 12,
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 15,
    color: "#38bdf8",
    fontWeight: "600",
    marginTop: 4,
  },
  token: {
    fontSize: 13,
    color: "#e2e8f0",
    marginTop: 4,
    fontFamily: "monospace",
  },
  button: {
    backgroundColor: "#0284c7",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonSecondary: {
    backgroundColor: "#334155",
  },
  buttonOutline: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#38bdf8",
  },
  buttonText: {
    color: "#f8fafc",
    fontSize: 15,
    fontWeight: "600",
  },
});
