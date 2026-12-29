import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "@/context/ThemeContext";
import {
  EXPO_GO_ANDROID_PUSH_MESSAGE,
  isExpoGoAndroid,
  registerForPushNotificationsAsync,
  sendLocalTestNotification,
} from "../utils/notifications";

export default function NotifTestScreen() {
  const { colors } = useTheme();
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState(
    "Pilih aksi untuk mulai mengetes notifikasi.",
  );
  const [activeAction, setActiveAction] = useState<"token" | "local" | null>(
    null,
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleGenerateToken = async () => {
    setActiveAction("token");
    setStatus("Meminta izin dan membuat Expo Push Token...");
    try {
      const generatedToken = await registerForPushNotificationsAsync();
      setToken(generatedToken);
      setStatus(
        generatedToken
          ? "Expo Push Token berhasil dibuat."
          : isExpoGoAndroid
            ? EXPO_GO_ANDROID_PUSH_MESSAGE
            : "Token tidak tersedia. Periksa izin notifikasi atau jalankan di perangkat.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setToken(null);
      setStatus(`Gagal membuat token: ${message}`);
    } finally {
      setActiveAction(null);
    }
  };

  const handleLocalTest = async () => {
    setActiveAction("local");
    setStatus("Menjadwalkan notifikasi lokal...");
    try {
      await sendLocalTestNotification();
      setStatus("Notifikasi lokal dijadwalkan untuk 2 detik lagi.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Gagal menjadwalkan notifikasi: ${message}`);
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.bg }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          hitSlop={8}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          onPress={handleBack}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.topBarTitle, { color: colors.text }]}>
          Tes Notifikasi
        </Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.inner}>
          <Text style={[styles.title, { color: colors.text }]}>
            Diagnostik Notifikasi
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Uji izin push token Expo dan notifikasi lokal PrintEase Studio.
          </Text>

          <View
            style={[
              styles.card,
              {
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <Text style={[styles.label, { color: colors.textMuted }]}>
              Status
            </Text>
            <Text style={[styles.status, { color: colors.success }]}>
              {status}
            </Text>
            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />
            <Text style={[styles.label, { color: colors.textMuted }]}>
              Expo Push Token
            </Text>
            <Text
              style={[
                styles.token,
                {
                  color: colors.text,
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
              selectable
            >
              {token ?? "Token belum dibuat"}
            </Text>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              Salin token untuk menguji push di expo.dev/notifications.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={activeAction !== null}
            onPress={() => void handleGenerateToken()}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.accent },
              activeAction !== null && styles.buttonDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.buttonText}>
              {activeAction === "token"
                ? "Membuat token..."
                : "Generate Expo Push Token"}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={activeAction !== null}
            onPress={() => void handleLocalTest()}
            style={({ pressed }) => [
              styles.button,
              styles.secondaryButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              activeAction !== null && styles.buttonDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
              {activeAction === "local"
                ? "Menjadwalkan..."
                : "Tes Notifikasi Lokal (2 detik)"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  spacer: {
    width: 40,
  },
  container: {
    flexGrow: 1,
    padding: 20,
  },
  inner: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    gap: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  card: {
    gap: 8,
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
  },
  divider: {
    height: 1,
    marginVertical: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
  status: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  token: {
    fontFamily: "monospace",
    fontSize: 13,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
  },
  button: {
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  secondaryButton: {
    borderWidth: 1,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  pressed: {
    opacity: 0.8,
  },
});
