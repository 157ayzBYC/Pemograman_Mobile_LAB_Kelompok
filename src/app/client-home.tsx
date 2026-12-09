import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFotocopy } from "@/context/fotocopy-context";

export default function ClientHomeScreen() {
  const {
    userName,
    activeClientId,
    logout,
    orders,
    voiceNotes,
    textChats,
    atkPurchases,
  } = useFotocopy();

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

  function handleLogout() {
    logout();
    router.replace("/");
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.rowGap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>🙋</Text>
            </View>
            <View>
              <Text style={styles.kicker}>CLIENT</Text>
              <Text style={styles.title}>{userName || "Client"}</Text>
            </View>
          </View>
          <Pressable style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutText}>🚪 Keluar</Text>
          </Pressable>
        </View>

        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>💬 Room Chat dengan Admin</Text>
          <Text style={styles.heroDesc}>
            📄 Dokumen • ✏️ Beli ATK • 🎙️ Voice Note & ⌨️ Chat Teks dalam satu
            room.
          </Text>
          <Text style={styles.heroStats}>
            📄 {docCount} • ✏️ {buyCount} • 🎙️ {vnCount} • 💬 {txtCount}
          </Text>
          <Pressable
            style={styles.ctaBtn}
            onPress={() =>
              router.push({
                pathname: "/client-room",
                params: { clientId: activeClientId },
              })
            }
          >
            <Text style={styles.ctaText}>💬 Buka Room</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FBF9F6" },
  container: { flex: 1, padding: 20, justifyContent: "center", gap: 20 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22 },
  kicker: {
    fontSize: 11,
    fontWeight: "800",
    color: "#254EDB",
    letterSpacing: 0.9,
  },
  title: { fontSize: 24, fontWeight: "800", color: "#18181B" },
  logoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E2DA",
  },
  logoutText: { fontSize: 12, fontWeight: "700", color: "#57534E" },
  heroCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E7E2DA",
    gap: 10,
  },
  heroTitle: { fontSize: 18, fontWeight: "800", color: "#18181B" },
  heroDesc: { fontSize: 13, color: "#57534E", lineHeight: 20 },
  heroStats: { fontSize: 12, fontWeight: "700", color: "#0D9488" },
  ctaBtn: {
    marginTop: 6,
    backgroundColor: "#254EDB",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  ctaText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
