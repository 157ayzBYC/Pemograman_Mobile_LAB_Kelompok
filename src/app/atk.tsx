import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text, //test
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFotocopy } from "@/context/fotocopy-context";

export default function AtkScreen() {
  const { atkItems, buyAtkItem, restockAtkItem, currentRole } = useFotocopy();
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  function getQty(id: string) {
    return quantities[id] ?? 1;
  }

  function changeQty(id: string, delta: number) {
    setQuantities((prev) => {
      const next = Math.max(1, (prev[id] ?? 1) + delta);
      return { ...prev, [id]: next };
    });
  }

  function handleBuy(id: string) {
    const qty = getQty(id);
    const res = buyAtkItem(id, qty);
    Alert.alert(res.ok ? "Berhasil" : "Stok Tidak Cukup", res.message);
  }

  function handleRestock(id: string, name: string, addQty: number) {
    restockAtkItem(id, addQty);
    Alert.alert("Restock Berhasil", `+${addQty} stok ditambahkan ke ${name}.`);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Katalog & Stok ATK</Text>
        <Text style={styles.subtitle}>
          Peran aktif: {currentRole ?? "Client"}. Pembelian Client otomatis
          mengurangi stok; Admin dapat menambah stok (restock) secara sinkron.
        </Text>

        {atkItems.map((item) => {
          const qty = getQty(item.id);
          return (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.stockText}>Stok: {item.stock}</Text>
              </View>
              <Text style={styles.priceText}>
                Rp {item.price.toLocaleString("id-ID")} / pcs
              </Text>

              <View style={styles.qtyRow}>
                <Pressable
                  style={styles.qtyBtn}
                  onPress={() => changeQty(item.id, -1)}
                >
                  <Text style={styles.qtyBtnText}>-</Text>
                </Pressable>
                <Text style={styles.qtyValue}>Jumlah: {qty}</Text>
                <Pressable
                  style={styles.qtyBtn}
                  onPress={() => changeQty(item.id, 1)}
                >
                  <Text style={styles.qtyBtnText}>+</Text>
                </Pressable>
              </View>

              <Pressable
                style={[styles.buyBtn, item.stock === 0 && styles.disabledBtn]}
                disabled={item.stock === 0}
                onPress={() => handleBuy(item.id)}
              >
                <Text style={styles.actionText}>
                  {item.stock === 0
                    ? "Stok Habis"
                    : `Beli ${qty}x (Rp ${(item.price * qty).toLocaleString("id-ID")})`}
                </Text>
              </Pressable>

              <View style={styles.restockRow}>
                <Pressable
                  style={styles.restockBtn}
                  onPress={() => handleRestock(item.id, item.name, 5)}
                >
                  <Text style={styles.restockText}>+5 Restock (Admin)</Text>
                </Pressable>
                <Pressable
                  style={styles.restockBtn}
                  onPress={() => handleRestock(item.id, item.name, 10)}
                >
                  <Text style={styles.restockText}>+10 Restock (Admin)</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: "800", color: "#0F172A" },
  subtitle: { fontSize: 13, color: "#475569", lineHeight: 19 },
  itemCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemName: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  stockText: { fontSize: 13, fontWeight: "700", color: "#0F766E" },
  priceText: { fontSize: 14, color: "#334155", fontWeight: "600" },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 2 },
  qtyBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  qtyValue: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  buyBtn: {
    backgroundColor: "#1E3A8A",
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
  },
  disabledBtn: { backgroundColor: "#94A3B8" },
  actionText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  restockRow: { flexDirection: "row", gap: 8 },
  restockBtn: {
    flex: 1,
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#0F766E",
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  restockText: { color: "#0F766E", fontWeight: "700", fontSize: 12 },
});
