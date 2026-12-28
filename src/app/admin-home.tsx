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

export default function AdminHomeScreen() {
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

  function handleLogout() {
    logoutFotocopy();
    void logoutAuth().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Keluar", message);
    });
    router.replace("/");
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.rowGap}>
            <View style={styles.adminBadge}>
              <Text style={styles.adminBadgeIcon}>🛡️</Text>
            </View>
            <View>
              <Text style={styles.kicker}>ADMIN</Text>
              <Text style={styles.title}>{userName || "Admin Fotocopy"}</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keluar dari akun"
            style={styles.logoutBtn}
            onPress={() => void handleLogout()}
          >
            <Text style={styles.logoutText}>Keluar</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>💬 Room Client</Text>

        {clientAccounts.map((cli) => {
          const docCount = orders.filter((o) => o.clientId === cli.id).length;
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
              style={styles.roomCard}
              onPress={() =>
                router.push({
                  pathname: "/client-room",
                  params: { clientId: cli.id },
                })
              }
            >
              <View style={styles.row}>
                <Text style={styles.roomName}>🙋 {cli.name}</Text>
                <Text style={styles.pill}>Buka →</Text>
              </View>
              <Text style={styles.meta}>
                📄 {docCount} Dok • 🛒 {buyCount} ATK • 🎙️ {vnCount} VN • 💬{" "}
                {txtCount} Chat
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FBF9F6" },
  container: { padding: 20, gap: 14 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 10 },
  adminBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    alignItems: "center",
    justifyContent: "center",
  },
  adminBadgeIcon: { fontSize: 22 },
  kicker: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0D9488",
    letterSpacing: 0.9,
  },
  title: { fontSize: 24, fontWeight: "800", color: "#18181B" },
  logoutBtn: {
    minWidth: 88,
    minHeight: 48,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#DC2626",
  },
  logoutText: { fontSize: 13, fontWeight: "800", color: "#FFFFFF" },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#18181B" },
  roomCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    gap: 6,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  roomName: { fontSize: 15, fontWeight: "800", color: "#18181B" },
  pill: {
    backgroundColor: "#F0FDFA",
    color: "#0D9488",
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  meta: { fontSize: 12, color: "#78716C" },
});
