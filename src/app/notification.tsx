
import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from "react-native";

import {
  sendLocalNotification,
  scheduleNotification,
  cancelScheduledNotifications,
  registerForPushNotifications,
} from "@/lib/notifications";

export default function NotificationScreen() {
  const [pushToken, setPushToken] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLocalNotification() {
    try {
      await sendLocalNotification(
        "Fotocopy Online",
        "Ini adalah pengujian Local Notification Modul 6."
      );
      Alert.alert("Berhasil", "Notifikasi lokal dikirim.");
    } catch (error) {
      Alert.alert("Gagal", String(error));
    }
  }

  async function handleScheduleNotification() {
    try {
      await scheduleNotification();
      Alert.alert(
        "Berhasil",
        "Notifikasi dijadwalkan 5 detik dari sekarang."
      );
    } catch (error) {
      Alert.alert("Gagal", String(error));
    }
  }

  async function handleCancelNotification() {
    try {
      await cancelScheduledNotifications();
      Alert.alert("Berhasil", "Semua notifikasi terjadwal dibatalkan.");
    } catch (error) {
      Alert.alert("Gagal", String(error));
    }
  }

  async function handleRegisterToken() {
    try {
      setLoading(true);
      const token = await registerForPushNotifications();
      setPushToken(token);
      Alert.alert("Berhasil", "Push Token berhasil didaftarkan.");
    } catch (error) {
      Alert.alert("Gagal", String(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Demo Modul 6</Text>
      <Text style={styles.subtitle}>Notification Center</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={handleLocalNotification}
      >
        <Text style={styles.buttonText}>1. Local Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={handleScheduleNotification}
      >
        <Text style={styles.buttonText}>2. Scheduled Notification (5 detik)</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.cancelButton]}
        onPress={handleCancelNotification}
      >
        <Text style={styles.buttonText}>3. Cancel Scheduled Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.tokenButton]}
        onPress={handleRegisterToken}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Mendaftarkan..." : "4. Register Push Token"}
        </Text>
      </TouchableOpacity>

      {pushToken !== "" && (
        <View style={styles.tokenContainer}>
          <Text style={styles.tokenTitle}>Expo Push Token:</Text>
          <Text selectable style={styles.tokenText}>
            {pushToken}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: "#F8FAFC",
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#1E293B",
  },
  subtitle: {
    fontSize: 15,
    color: "#64748B",
    marginBottom: 25,
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
  },
  cancelButton: {
    backgroundColor: "#DC2626",
  },
  tokenButton: {
    backgroundColor: "#059669",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    textAlign: "center",
  },
  tokenContainer: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 10,
    marginTop: 15,
  },
  tokenTitle: {
    fontWeight: "bold",
    marginBottom: 8,
    color: "#1E293B",
  },
  tokenText: {
    color: "#334155",
    fontSize: 12,
  },
});
