import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useFotocopy } from "@/context/fotocopy-context";
import { useTheme } from "@/context/ThemeContext";

export default function AdminHomeScreen() {
  const { isDark, colors, toggleTheme } = useTheme();
  const {
    userName,
    logout: logoutFotocopy,
    clientAccounts,
    orders,
    voiceNotes,
    textChats,
    atkPurchases,
  } = useFotocopy();
  const { logout: logoutAuth } = useAuth();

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
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <View style={styles.rowGap}>
              <View
                style={[
                  styles.adminBadge,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={colors.accent}
                />
              </View>
              <View style={styles.nameBlock}>
                <Text style={[styles.roleLabel, { color: colors.textMuted }]}>
                  Admin
                </Text>
                <Text
                  style={[styles.title, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {userName || "Admin Fotocopy"}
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
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Keluar dari akun"
                style={({ pressed }) => [
                  styles.logoutBtn,
                  { backgroundColor: colors.danger },
                  pressed && styles.pressed,
                ]}
                onPress={() => void handleLogout()}
              >
                <Text style={styles.logoutText}>Keluar</Text>
              </Pressable>
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Room Client
          </Text>

          <View style={styles.list}>
            {clientAccounts.map((cli) => {
              const docCount = orders.filter(
                (o) => o.clientId === cli.id,
              ).length;
              const vnCount = voiceNotes.filter(
                (v) => v.clientId === cli.id,
              ).length;
              const txtCount = textChats.filter(
                (t) => t.clientId === cli.id,
              ).length;
              const buyCount = atkPurchases.filter(
                (p) => p.clientId === cli.id,
              ).length;

              return (
                <Pressable
                  key={cli.id}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.roomCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: "/client-room",
                      params: { clientId: cli.id },
                    })
                  }
                >
                  <View style={styles.row}>
                    <Text style={[styles.roomName, { color: colors.text }]}>
                      {cli.name}
                    </Text>
                    <View style={styles.openRow}>
                      <Text style={[styles.openText, { color: colors.accent }]}>
                        Buka
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.accent}
                      />
                    </View>
                  </View>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {docCount} Dokumen • {buyCount} ATK • {vnCount} VN •{" "}
                    {txtCount} Chat
                  </Text>
                </Pressable>
              );
            })}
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
  container: {
    padding: 20,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 18,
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
    gap: 12,
    flex: 1,
  },
  nameBlock: {
    flex: 1,
  },
  adminBadge: {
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
    gap: 8,
  },
  themeBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutBtn: {
    minWidth: 76,
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: -4,
  },
  list: {
    gap: 12,
  },
  roomCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  roomName: {
    fontSize: 15,
    fontWeight: "700",
  },
  openRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  openText: {
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.8,
  },
});
