import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useFotocopy } from "@/context/fotocopy-context";
import { useTheme } from "@/context/ThemeContext";

export default function ClientHomeScreen() {
  const { isDark, colors, toggleTheme } = useTheme();
  const accentTextColor = isDark ? colors.bg : colors.text;
  const {
    userName,
    activeClientId,
    logout: logoutFotocopy,
    orders,
    voiceNotes,
    textChats,
    atkPurchases,
  } = useFotocopy();
  const { logout: logoutAuth } = useAuth();

  const docCount = orders.filter((o) => o.clientId === activeClientId).length;
  const vnCount = voiceNotes.filter(
    (v) => v.clientId === activeClientId,
  ).length;
  const txtCount = textChats.filter(
    (t) => t.clientId === activeClientId,
  ).length;
  const buyCount = atkPurchases.filter(
    (p) => p.clientId === activeClientId,
  ).length;

  async function handleLogout() {
    logoutFotocopy();
    try {
      await logoutAuth();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Keluar", message);
    }
    router.replace("/");
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.bg }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.rowGap}>
            <View
              style={[styles.avatar, { backgroundColor: colors.accentSoft }]}
            >
              <Ionicons name="person-outline" size={20} color={colors.accent} />
            </View>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>
                {userName || "rifadz"}
              </Text>
              <Text style={[styles.roleLabel, { color: colors.textMuted }]}>
                Akun Client
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isDark ? "Ganti ke tema terang" : "Ganti ke tema gelap"
              }
              hitSlop={6}
              style={({ pressed }) => [
                styles.themeBtn,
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
                size={19}
                color={colors.text}
              />
              <Text style={[styles.themeText, { color: colors.text }]}>
                {isDark ? "Terang" : "Gelap"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Keluar dari akun"
              style={({ pressed }) => [
                styles.logoutBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.danger,
                },
                pressed && styles.pressed,
              ]}
              onPress={() => void handleLogout()}
            >
              <Ionicons
                name="log-out-outline"
                size={16}
                color={colors.danger}
              />
              <Text style={[styles.logoutText, { color: colors.danger }]}>
                Keluar
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            Room Chat dengan Admin
          </Text>
          <Text style={[styles.heroDesc, { color: colors.textMuted }]}>
            Kirim dokumen, pesan ATK, voice note, dan chat teks dalam satu room.
          </Text>

          <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.statItem, { color: colors.textMuted }]}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {docCount}
              </Text>{" "}
              Dokumen
            </Text>
            <Text style={[styles.statItem, { color: colors.textMuted }]}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {buyCount}
              </Text>{" "}
              ATK
            </Text>
            <Text style={[styles.statItem, { color: colors.textMuted }]}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {vnCount}
              </Text>{" "}
              VN
            </Text>
            <Text style={[styles.statItem, { color: colors.textMuted }]}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {txtCount}
              </Text>{" "}
              Chat
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.ctaBtn,
              { backgroundColor: colors.accent },
              pressed && styles.pressed,
            ]}
            onPress={() =>
              router.push({
                pathname: "/client-room",
                params: { clientId: activeClientId },
              })
            }
          >
            <Ionicons
              name="chatbubbles-outline"
              size={18}
              color={accentTextColor}
            />
            <Text style={[styles.ctaText, { color: accentTextColor }]}>
              Buka Room
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
    gap: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  rowGap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  roleLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  themeBtn: {
    minHeight: 48,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  themeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: "600",
  },
  heroCard: {
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  statItem: {
    fontSize: 13,
  },
  statValue: {
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  ctaBtn: {
    marginTop: 6,
    height: 50,
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontSize: 15,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.8,
  },
});
