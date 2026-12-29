import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFotocopy } from "@/context/fotocopy-context";
import { useTheme } from "@/context/ThemeContext";

export default function LandingScreen() {
  const { isDark, colors, toggleTheme } = useTheme();
  const { currentRole } = useFotocopy();
  const activeDashboard =
    currentRole === "Admin"
      ? "/admin-home"
      : currentRole === "Client"
        ? "/client-home"
        : null;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.bg }]}
      edges={["top", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <View style={styles.header}>
            <View style={styles.headerSpacer} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isDark ? "Ganti ke tema terang" : "Ganti ke tema gelap"
              }
              style={({ pressed }) => [
                styles.themeButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
                pressed && styles.pressed,
              ]}
              onPress={toggleTheme}
            >
              <Ionicons
                name={isDark ? "sunny-outline" : "moon-outline"}
                size={20}
                color={colors.text}
              />
              <Text style={[styles.themeLabel, { color: colors.text }]}>
                {isDark ? "Terang" : "Gelap"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.main}>
            <View
              style={[styles.printerMark, { backgroundColor: colors.accent }]}
              accessible={false}
            >
              <Ionicons name="print-outline" size={34} color="#FFFFFF" />
            </View>
            <Text style={[styles.brandName, { color: colors.text }]}>
              PrintEase Studio
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.subtitle, { color: colors.textMuted }]}
            >
              Print, scan, fotocopy, dan ATK.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Masuk atau daftar"
              style={({ pressed }) => [
                styles.primaryButton,
                { backgroundColor: colors.accent },
                pressed && styles.pressed,
              ]}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.primaryButtonText}>Masuk / Daftar</Text>
            </Pressable>

            {activeDashboard && (
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.resumeButton,
                  { borderColor: colors.border },
                  pressed && styles.pressed,
                ]}
                onPress={() => router.replace(activeDashboard)}
              >
                <Text style={[styles.resumeButtonText, { color: colors.text }]}>
                  Lanjutkan sebagai {currentRole}
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka halaman tes notifikasi"
              hitSlop={8}
              style={({ pressed }) => pressed && styles.pressed}
              onPress={() => router.push("/notif-test")}
            >
              <Text style={[styles.footerLink, { color: colors.textMuted }]}>
                Tes Notifikasi
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  inner: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    flexGrow: 1,
  },
  header: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerSpacer: {
    flex: 1,
  },
  themeButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  themeLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  main: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingVertical: 24,
  },
  printerMark: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    marginBottom: 4,
  },
  brandName: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  primaryButton: {
    minHeight: 54,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    marginTop: 8,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  resumeButton: {
    minHeight: 48,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 12,
  },
  resumeButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  footer: {
    alignItems: "center",
    paddingTop: 12,
  },
  footerLink: {
    fontSize: 14,
    lineHeight: 20,
    textDecorationLine: "underline",
  },
  pressed: {
    opacity: 0.75,
  },
});
