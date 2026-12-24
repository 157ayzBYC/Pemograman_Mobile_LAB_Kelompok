import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  registerForPushNotificationsAsync,
  sendLocalOrderNotification,
} from "../lib/notificationService";

export default function NotifTestScreen() {
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState("Lagi cek izin notif...");
  const [loading, setLoading] = useState(false);

  const loadToken = async () => {
    setLoading(true);
    setStatus("Lagi cek izin notif...");
    const res = await registerForPushNotificationsAsync();
    setToken(res.token);
    setStatus(res.status);
    setLoading(false);
  };

  useEffect(() => {
    loadToken();
  }, []);

  const handleInstant = async () => {
    await sendLocalOrderNotification(
      "Pesanan Beres!",
      "Dokumen kamu udah kelar dicetak, gas ambil di kasir.",
      "/client-home",
      0,
    );
  };

  const handleScheduled = async () => {
    await sendLocalOrderNotification(
      "Jangan Lupa Ambil!",
      "Hasil fotocopy kamu udah nungguin nih di toko.",
      "/client-home",
      5,
    );
    Alert.alert(
      "Sip, udah dijadwalin!",
      "Coba minimize atau tutup app-nya, notif bakal muncul dalam 5 detik.",
    );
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
      </View>

      <Pressable
        style={[styles.button, styles.buttonOutline]}
        onPress={loadToken}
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
