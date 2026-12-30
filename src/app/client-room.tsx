    import { Ionicons } from "@expo/vector-icons";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as DocumentPicker from "expo-document-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import {
  ServiceType,
  TextChatItem,
  useFotocopy,
  VoiceNoteItem,
} from "@/context/fotocopy-context";
import { type ThemeColors, useTheme } from "@/context/ThemeContext";
import { fetchProductsFromApi } from "@/services/productService";
import { ProductItem } from "@/types/product";

type RoomTab = "dokumen" | "atk" | "chat";

function parseRoomTab(value?: string): RoomTab {
  if (value === "dokumen" || value === "atk" || value === "chat") {
    return value;
  }
  return "dokumen";
}

type TimelineEntry =
  | { kind: "text"; createdAt: number; data: TextChatItem }
  | { kind: "voice"; createdAt: number; data: VoiceNoteItem };

function VoiceBubble({
  item,
  isMine,
  activeUri,
  onSelectPlay,
}: {
  item: VoiceNoteItem;
  isMine: boolean;
  activeUri: string | null;
  onSelectPlay: (uri: string) => void;
}) {
  const { colors, isDark } = useTheme();
  const accentTextColor = isDark ? colors.bg : colors.text;
  const styles = useMemo(
    () => createRoomStyles(colors, accentTextColor),
    [colors, accentTextColor],
  );
  const player = useAudioPlayer(item.uri);
  const status = useAudioPlayerStatus(player);
  const isPlaying = activeUri === item.uri && status.playing;

  async function handlePlay() {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      if (status.playing) {
        player.pause();
        return;
      }

      if (
        status.duration > 0 &&
        status.currentTime >= Math.max(0, status.duration - 0.1)
      ) {
        await player.seekTo(0);
      }

      onSelectPlay(item.uri);
      player.play();
    } catch (err) {
      console.log("ERROR PLAY VN:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Memutar", message);
    }
  }

  return (
    <View
      style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}
    >
      <View style={styles.row}>
        <View style={styles.sender}>
          <Ionicons
            name="mic-outline"
            size={15}
            color={isMine ? accentTextColor : colors.textMuted}
          />
          <Text style={[styles.bubbleSender, isMine && styles.textMine]}>
            {item.senderName}
          </Text>
        </View>
        <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
          {item.timeLabel}
        </Text>
      </View>
      <Pressable style={styles.playBtn} onPress={handlePlay}>
        <Ionicons
          name={isPlaying ? "pause-outline" : "play-outline"}
          size={17}
          color={isMine ? accentTextColor : colors.text}
        />
        <Text style={[styles.playText, isMine && styles.playTextMine]}>
          {isPlaying ? "Jeda" : "Putar Voice Note"}
        </Text>
      </Pressable>
    </View>
  );
}

export default function ClientRoomScreen() {
  const { isDark, colors, toggleTheme } = useTheme();
  const accentTextColor = isDark ? colors.bg : colors.text;
  const styles = useMemo(
    () => createRoomStyles(colors, accentTextColor),
    [colors, accentTextColor],
  );
  const params = useLocalSearchParams<{
    clientId?: string;
    tab?: string;
    notifId?: string;
  }>();
  const {
    currentRole,
    activeClientId,
    clientAccounts,
    sessionPerms,
    setSessionPerm,
    atkItems,
    atkPurchases,
    buyAtkItem,
    restockAtkItem,
    orders,
    submitDocumentOrder,
    deleteOrder,
    clearAllOrders,
    updateOrderStatus,
    voiceNotes,
    addVoiceNote,
    textChats,
    addTextChat,
    logout: logoutFotocopy,
  } = useFotocopy();
  const { logout: logoutAuth } = useAuth();

  const roomClientId =
    params.clientId || activeClientId || clientAccounts[0]?.id || "cli-1";
  const roomClient =
    clientAccounts.find((c) => c.id === roomClientId) ?? clientAccounts[0];
  const senderRole = currentRole ?? "Client";
  const isAdmin = senderRole === "Admin";

  const [tab, setTab] = useState<RoomTab>(() => parseRoomTab(params.tab));

  useEffect(() => {
    if (
      params.tab === "dokumen" ||
      params.tab === "atk" ||
      params.tab === "chat"
    ) {
      setTab(params.tab);
    }
  }, [params.tab, params.notifId]);

  function handleBack() {
    router.replace(isAdmin ? "/admin-home" : "/client-home");
  }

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

  function confirmDeleteOrder(orderId: string) {
    Alert.alert("Hapus Pesanan?", "Pesanan ini akan dihapus dari daftar.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => void deleteOrder(orderId),
      },
    ]);
  }

  function confirmDeleteAllOrders() {
    Alert.alert(
      "Hapus Semua Pesanan?",
      "Semua pesanan di room ini akan dihapus dari daftar.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus Semua",
          style: "destructive",
          onPress: () => void clearAllOrders(roomClientId),
        },
      ],
    );
  }

  const [pickedDoc, setPickedDoc] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [isPickingDoc, setIsPickingDoc] = useState(false);
  const pickingDocRef = useRef(false);
  const [serviceType, setServiceType] = useState<ServiceType>("Print");
  const [printNote, setPrintNote] = useState("A4 • Hitam Putih");

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [apiProducts, setApiProducts] = useState<ProductItem[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiLoadedOnce, setApiLoadedOnce] = useState(false);

  async function handleLoadApiProducts() {
    setApiLoading(true);
    setApiError(null);
    try {
      const items = await fetchProductsFromApi();
      setApiProducts(items);
      setApiLoadedOnce(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Gagal memuat katalog dari API.";
      setApiError(message);
    } finally {
      setApiLoading(false);
    }
  }

  const [activeUri, setActiveUri] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const roomOrders = orders.filter((o) => o.clientId === roomClientId);
  const roomVoices = voiceNotes.filter((v) => v.clientId === roomClientId);
  const roomTexts = textChats.filter((t) => t.clientId === roomClientId);
  const roomPurchases = atkPurchases.filter((p) => p.clientId === roomClientId);

  const timeline = useMemo<TimelineEntry[]>(() => {
    const texts: TimelineEntry[] = roomTexts.map((data, idx) => ({
      kind: "text",
      createdAt: Number(data.id.replace(/\D/g, "")) || idx,
      data,
    }));
    const voices: TimelineEntry[] = roomVoices.map((data, idx) => ({
      kind: "voice",
      createdAt: Number(data.id.replace(/\D/g, "")) || idx,
      data,
    }));
    return [...texts, ...voices].sort((a, b) => a.createdAt - b.createdAt);
  }, [roomTexts, roomVoices]);

  useEffect(() => {
    (async () => {
      try {
        await AudioModule.getRecordingPermissionsAsync();
      } catch (err) {
        console.log("ERROR CHECK MIC:", err);
      }
    })();
  }, [sessionPerms.mic]);

  function askDocPermission(): Promise<boolean> {
    if (sessionPerms.doc) return Promise.resolve(true);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (granted: boolean) => {
        if (settled) return;
        settled = true;
        resolve(granted);
      };

      Alert.alert(
        "Izin Akses Dokumen Perangkat",
        "Izinkan aplikasi mengakses file dokumen dari penyimpanan perangkat untuk keperluan cetak/scan?",
        [
          {
            text: "Tolak",
            style: "cancel",
            onPress: () => {
              setSessionPerm("doc", false);
              Alert.alert("Izin Ditolak", "Akses dokumen tidak diizinkan.");
              finish(false);
            },
          },
          {
            text: "Izinkan",
            onPress: () => {
              setSessionPerm("doc", true);
              finish(true);
            },
          },
        ],
        {
          cancelable: true,
          onDismiss: () => finish(false),
        },
      );
    });
  }

  function askKeyboardPermission(): Promise<boolean> {
    if (sessionPerms.keyboard) return Promise.resolve(true);

    return new Promise((resolve) => {
      Alert.alert(
        "Izin Akses Input Keyboard",
        "Izinkan penggunaan input keyboard perangkat untuk mengirim pesan teks pada room ini?",
        [
          {
            text: "Tolak",
            style: "cancel",
            onPress: () => {
              setSessionPerm("keyboard", false);
              Alert.alert("Izin Ditolak", "Input keyboard tidak diaktifkan.");
              resolve(false);
            },
          },
          {
            text: "Izinkan",
            onPress: () => {
              setSessionPerm("keyboard", true);
              resolve(true);
            },
          },
        ],
      );
    });
  }

  function askMicPermission(): Promise<boolean> {
    if (sessionPerms.mic) return Promise.resolve(true);

    return new Promise((resolve) => {
      Alert.alert(
        "Izin Mikrofon Perangkat",
        "Izinkan aplikasi mengakses mikrofon perangkat untuk merekam voice note?",
        [
          {
            text: "Tolak",
            style: "cancel",
            onPress: () => {
              setSessionPerm("mic", false);
              Alert.alert("Izin Ditolak", "Mikrofon tidak diizinkan.");
              resolve(false);
            },
          },
          {
            text: "Izinkan",
            onPress: async () => {
              try {
                const req =
                  await AudioModule.requestRecordingPermissionsAsync();
                setSessionPerm("mic", req.granted);
                if (!req.granted) {
                  Alert.alert(
                    "Izin Ditolak",
                    "Aktifkan izin mikrofon di pengaturan perangkat.",
                  );
                }
                resolve(req.granted);
              } catch (err) {
                console.log("ERROR REQ MIC:", err);
                resolve(false);
              }
            },
          },
        ],
      );
    });
  }

  async function handlePickDoc() {
    if (pickingDocRef.current) return;
    pickingDocRef.current = true;
    setIsPickingDoc(true);

    try {
      const ok = await askDocPermission();
      if (!ok) return;

      const res = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (res.canceled) return;
      setPickedDoc(res.assets[0]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log("ERROR PICK DOC:", err);
      if (message.includes("Different document picking in progress")) {
        Alert.alert(
          "Pemilih File Masih Aktif",
          "Tutup pemilih file sebelumnya terlebih dahulu, atau muat ulang aplikasi (Reload) jika masih tersangkut.",
        );
      } else {
        Alert.alert("Gagal", "Tidak dapat membuka file dokumen.");
      }
    } finally {
      pickingDocRef.current = false;
      setIsPickingDoc(false);
    }
  }

  async function handleSendDoc() {
    const ok = await askDocPermission();
    if (!ok) return;
    if (!pickedDoc) {
      Alert.alert("Pilih File", "Pilih dokumen terlebih dahulu.");
      return;
    }

    submitDocumentOrder({
      clientId: roomClientId,
      clientName: roomClient?.name || "Client",
      serviceType,
      fileName: pickedDoc.name,
      mimeType: pickedDoc.mimeType ?? "application/octet-stream",
      sizeLabel: pickedDoc.size
        ? `${(pickedDoc.size / 1024).toFixed(2)} KB`
        : "Tidak diketahui",
      note: printNote.trim() || "Standar",
    });

    setPickedDoc(null);
    Alert.alert("Terkirim", "Dokumen masuk ke room dan terbaca oleh Admin.");
  }

  function getQty(id: string) {
    return quantities[id] ?? 1;
  }

  function changeQty(id: string, delta: number) {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(1, (prev[id] ?? 1) + delta),
    }));
  }

  async function handleStartRecord() {
    const ok = await askMicPermission();
    if (!ok) return;

    try {
      setActiveUri(null);
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      console.log("ERROR START RECORD:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Merekam", message);
    }
  }

  async function handleStopRecord() {
    try {
      await recorder.stop();
      const recordedUri = recorder.uri;
      console.log("RECORDED URI:", recordedUri);
      if (!recordedUri) {
        Alert.alert("Kosong", "URI rekaman tidak ditemukan.");
        return;
      }
      addVoiceNote(roomClientId, senderRole, recordedUri);
    } catch (err) {
      console.log("ERROR STOP RECORD:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Menghentikan", message);
    }
  }

  async function handleSendText() {
    const ok = await askKeyboardPermission();
    if (!ok) return;
    if (!chatInput.trim()) return;
    addTextChat(roomClientId, senderRole, chatInput);
    setChatInput("");
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.bg }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.roomHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kembali ke ${isAdmin ? "halaman Admin" : "halaman Client"}`}
          style={styles.backBtn}
          onPress={handleBack}
        >
          <Ionicons name="arrow-back" size={21} color={colors.text} />
        </Pressable>
        <View style={styles.roomHeading}>
          <Text style={styles.roomTitle}>
            {roomClient?.name || "rifadz"}
          </Text>
          <Text style={styles.roomSub}>
            {isAdmin ? "Akun Admin" : "Akun Client"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isDark ? "Ganti ke tema terang" : "Ganti ke tema gelap"
          }
          style={styles.themeBtn}
          onPress={toggleTheme}
        >
          <Ionicons
            name={isDark ? "sunny-outline" : "moon-outline"}
            size={18}
            color={colors.text}
          />
          <Text style={styles.themeText}>{isDark ? "Terang" : "Gelap"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keluar dari akun"
          style={styles.logoutBtn}
          onPress={() => void handleLogout()}
        >
          <Ionicons name="log-out-outline" size={16} color={colors.danger} />
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <View style={styles.tabs}>
          {(["dokumen", "atk", "chat"] as RoomTab[]).map((item) => {
            const active = tab === item;
            const label =
              item === "dokumen"
                ? `Dokumen (${roomOrders.length})`
                : item === "atk"
                  ? `ATK (${roomPurchases.length})`
                  : `Chat (${timeline.length})`;
            const icon =
              item === "dokumen"
                ? "document-text-outline"
                : item === "atk"
                  ? "bag-handle-outline"
                  : "chatbubble-ellipses-outline";

            return (
              <Pressable
                key={item}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setTab(item)}
              >
                <Ionicons
                  name={icon}
                  size={17}
                  color={active ? colors.accent : colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabText,
                    active && styles.tabTextActive,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === "dokumen" && (
          <View style={styles.gap12}>
            <View style={styles.orderHeader}>
              <Text style={styles.sectionTitle}>
                Pesanan ({roomOrders.length})
              </Text>
              {isAdmin && roomOrders.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.deleteAllBtn}
                  onPress={confirmDeleteAllOrders}
                >
                  <Ionicons name="trash-outline" size={15} color={colors.danger} />
                  <Text style={styles.deleteAllText}>Hapus Semua</Text>
                </Pressable>
              )}
            </View>

            {!isAdmin && (
              <View style={styles.card}>
                <View style={styles.serviceRow}>
                  {(["Print", "Scan", "Fotocopy"] as ServiceType[]).map((s) => (
                    <Pressable
                      key={s}
                      style={[
                        styles.chip,
                        serviceType === s && styles.chipActive,
                      ]}
                      onPress={() => setServiceType(s)}
                    >
                      <Ionicons
                        name={
                          s === "Print"
                            ? "print-outline"
                            : s === "Scan"
                              ? "scan-outline"
                              : "copy-outline"
                        }
                        size={18}
                        color={
                          serviceType === s
                            ? accentTextColor
                            : colors.textMuted
                        }
                      />
                      <Text
                        style={[
                          styles.chipText,
                          serviceType === s && styles.chipTextActive,
                        ]}
                      >
                        {s}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  style={[styles.primaryBtn, isPickingDoc && styles.disabledBtn]}
                  disabled={isPickingDoc}
                  onPress={() => void handlePickDoc()}
                >
                  <Ionicons
                    name={pickedDoc ? "refresh-outline" : "folder-open-outline"}
                    size={19}
                    color={isPickingDoc ? colors.textMuted : accentTextColor}
                  />
                  <Text
                    style={[
                      styles.btnText,
                      isPickingDoc && styles.disabledBtnText,
                    ]}
                  >
                    {isPickingDoc
                      ? "Membuka File..."
                      : pickedDoc
                        ? "Ganti File"
                        : "Pilih Dokumen"}
                  </Text>
                </Pressable>

                {pickedDoc && (
                  <View style={styles.pickedBox}>
                    <View style={styles.row}>
                      <Ionicons
                        name="document-text-outline"
                        size={18}
                        color={colors.accent}
                      />
                      <Text style={styles.bold}>{pickedDoc.name}</Text>
                    </View>
                    <TextInput
                      style={styles.input}
                      value={printNote}
                      onChangeText={setPrintNote}
                      placeholder="Catatan cetak / scan"
                      placeholderTextColor={colors.textMuted}
                    />
                    <Pressable
                      style={styles.sendDocBtn}
                      onPress={handleSendDoc}
                    >
                      <Ionicons
                        name="paper-plane-outline"
                        size={17}
                        color={colors.accent}
                      />
                      <Text style={styles.sendDocText}>Kirim ke Room</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {roomOrders.map((ord) => (
              <View key={ord.id} style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.row}>
                    <Ionicons
                      name="document-text-outline"
                      size={18}
                      color={colors.accent}
                    />
                    <Text style={styles.bold}>
                      [{ord.serviceType}] {ord.fileName}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>{ord.createdAt}</Text>
                </View>
                <Text style={styles.meta}>
                  {ord.note} • {ord.sizeLabel}
                </Text>
                <Text style={styles.statusText}>Status: {ord.status}</Text>
                {isAdmin && (
                  <View style={styles.rowGap}>
                    <Pressable
                      style={styles.smallPrimary}
                      onPress={() =>
                        updateOrderStatus(ord.id, "Sedang Dikerjakan")
                      }
                    >
                      <Ionicons
                        name="construct-outline"
                        size={14}
                        color={accentTextColor}
                      />
                      <Text style={styles.smallBtnText}>Proses</Text>
                    </Pressable>
                    <Pressable
                      style={styles.smallTeal}
                      onPress={() => updateOrderStatus(ord.id, "Selesai")}
                    >
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={14}
                        color={colors.accent}
                      />
                      <Text style={styles.smallCompleteText}>Selesai</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      style={styles.smallDelete}
                      onPress={() => confirmDeleteOrder(ord.id)}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={14}
                        color={colors.danger}
                      />
                      <Text style={styles.smallDeleteText}>Hapus</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {tab === "atk" && (
          <View style={styles.gap12}>
            {isAdmin && (
              <View style={styles.card}>
                <View style={styles.row}>
                  <Ionicons
                    name="bag-handle-outline"
                    size={18}
                    color={colors.accent}
                  />
                  <Text style={styles.sectionTitle}>
                    Dibeli oleh {roomClient?.name ?? "Client"} (
                    {roomPurchases.length})
                  </Text>
                </View>

                {roomPurchases.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Client ini belum melakukan pembelian ATK.
                  </Text>
                ) : (
                  roomPurchases.map((pur) => (
                    <View key={pur.id} style={styles.purchaseRow}>
                      <View style={styles.flex1}>
                        <View style={styles.sender}>
                          <Ionicons
                            name="bag-handle-outline"
                            size={17}
                            color={colors.accent}
                          />
                          <Text style={styles.purchaseItem}>
                            {pur.itemName} × {pur.qty}
                          </Text>
                        </View>
                        <Text style={styles.meta}>
                          Total: Rp {pur.totalPrice.toLocaleString("id-ID")}
                        </Text>
                      </View>
                      <Text style={styles.timeText}>{pur.timeLabel}</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {atkItems.map((item) => {
              const qty = getQty(item.id);
              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.row}>
                    <View style={styles.sender}>
                      <Ionicons
                        name="bag-handle-outline"
                        size={18}
                        color={colors.accent}
                      />
                      <Text style={styles.itemName}>{item.name}</Text>
                    </View>
                    <Text style={styles.stockText}>Stok: {item.stock}</Text>
                  </View>
                  <Text style={styles.meta}>
                    Rp {item.price.toLocaleString("id-ID")} / pcs
                  </Text>

                  {!isAdmin ? (
                    <>
                      <View style={styles.qtyRow}>
                        <Pressable
                          style={styles.qtyBtn}
                          onPress={() => changeQty(item.id, -1)}
                        >
                          <Text style={styles.qtyBtnText}>-</Text>
                        </Pressable>
                        <Text style={styles.bold}>{qty}</Text>
                        <Pressable
                          style={styles.qtyBtn}
                          onPress={() => changeQty(item.id, 1)}
                        >
                          <Text style={styles.qtyBtnText}>+</Text>
                        </Pressable>
                      </View>

                      <Pressable
                        style={[
                          styles.primaryBtn,
                          item.stock === 0 && styles.disabledBtn,
                        ]}
                        disabled={item.stock === 0}
                        onPress={() => {
                          const res = buyAtkItem(item.id, qty);
                          Alert.alert(
                            res.ok ? "Berhasil" : "Gagal",
                            res.message,
                          );
                        }}
                      >
                        <Text
                          style={[
                            styles.btnText,
                            item.stock === 0 && styles.disabledBtnText,
                          ]}
                        >
                          {item.stock === 0
                            ? "Stok Habis"
                            : `Beli ${qty}x (Rp ${(
                                item.price * qty
                              ).toLocaleString("id-ID")})`}
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <View style={styles.rowGap}>
                      <Pressable
                        style={styles.restockBtn}
                        onPress={() => restockAtkItem(item.id, 5)}
                      >
                        <Ionicons
                          name="cube-outline"
                          size={16}
                          color={colors.text}
                        />
                        <Text style={styles.restockText}>+5 Restock</Text>
                      </Pressable>
                      <Pressable
                        style={styles.restockBtn}
                        onPress={() => restockAtkItem(item.id, 10)}
                      >
                        <Ionicons
                          name="cube-outline"
                          size={16}
                          color={colors.text}
                        />
                        <Text style={styles.restockText}>+10 Restock</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}

            <View style={styles.card}>
              <View style={styles.row}>
                <View style={styles.sender}>
                  <Ionicons
                    name="cloud-download-outline"
                    size={18}
                    color={colors.accent}
                  />
                  <Text style={styles.sectionTitle}>
                    Katalog Referensi Online (API)
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={apiLoading}
                  style={styles.apiLoadBtn}
                  onPress={() => void handleLoadApiProducts()}
                >
                  <Ionicons
                    name={apiLoadedOnce ? "refresh-outline" : "download-outline"}
                    size={15}
                    color={colors.accent}
                  />
                  <Text style={styles.apiLoadText}>
                    {apiLoading
                      ? "Memuat..."
                      : apiLoadedOnce
                        ? "Muat Ulang"
                        : "Muat API"}
                  </Text>
                </Pressable>
              </View>

              {apiLoading && (
                <View style={styles.apiStateBox}>
                  <ActivityIndicator color={colors.accent} />
                  <Text style={styles.meta}>
                    Mengambil data produk dari server eksternal...
                  </Text>
                </View>
              )}

              {apiError && !apiLoading && (
                <Text style={styles.apiErrorText}>{apiError}</Text>
              )}

              {!apiLoading && !apiError && !apiLoadedOnce && (
                <Text style={styles.emptyText}>
                  Tekan &ldquo;Muat API&rdquo; untuk mengambil daftar produk
                  eksternal (DummyJSON API).
                </Text>
              )}

              {!apiLoading &&
                !apiError &&
                apiProducts.map((prod) => (
                  <View key={prod.id} style={styles.purchaseRow}>
                    <View style={styles.flex1}>
                      <Text style={styles.purchaseItem}>{prod.name}</Text>
                      <Text style={styles.meta}>
                        {prod.category} • Stok: {prod.stock}{" "}
                        {prod.unit ?? "pcs"}
                      </Text>
                    </View>
                    <Text style={styles.stockText}>
                      $ {prod.price.toLocaleString("en-US")}
                    </Text>
                  </View>
                ))}
            </View>
          </View>
        )}

        {tab === "chat" && (
          <View style={styles.gap12}>
            <View style={styles.chatTimeline}>
              {timeline.length === 0 ? (
                <Text style={styles.emptyTextCenter}>
                  Belum ada pesan di room ini. Kirim teks atau rekam voice note
                  di bawah.
                </Text>
              ) : (
                timeline.map((entry) => {
                  const isMine = entry.data.sender === senderRole;

                  if (entry.kind === "voice") {
                    return (
                      <VoiceBubble
                        key={entry.data.id}
                        item={entry.data}
                        isMine={isMine}
                        activeUri={activeUri}
                        onSelectPlay={setActiveUri}
                      />
                    );
                  }

                  return (
                    <View
                      key={entry.data.id}
                      style={[
                        styles.bubble,
                        isMine ? styles.bubbleMine : styles.bubbleOther,
                      ]}
                    >
                      <View style={styles.row}>
                        <View style={styles.sender}>
                          <Ionicons
                            name="chatbubble-ellipses-outline"
                            size={15}
                            color={
                              isMine ? accentTextColor : colors.textMuted
                            }
                          />
                          <Text
                            style={[
                              styles.bubbleSender,
                              isMine && styles.textMine,
                            ]}
                          >
                            {entry.data.senderName}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.timeText,
                            isMine && styles.timeTextMine,
                          ]}
                        >
                          {entry.data.timeLabel}
                        </Text>
                      </View>
                      <Text
                        style={[styles.chatBody, isMine && styles.textMine]}
                      >
                        {entry.data.text}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>

            <View style={styles.card}>
              {!recorderState.isRecording ? (
                <Pressable
                  style={styles.recordBtn}
                  onPress={handleStartRecord}
                >
                  <Ionicons
                    name="mic-outline"
                    size={18}
                    color={accentTextColor}
                  />
                  <Text style={styles.btnText}>Rekam Voice Note</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.stopBtn} onPress={handleStopRecord}>
                  <Ionicons
                    name="stop-circle-outline"
                    size={18}
                    color={colors.danger}
                  />
                  <Text style={styles.stopText}>Stop & Kirim Voice Note</Text>
                </Pressable>
              )}

              <View style={styles.chatComposer}>
                <TextInput
                  style={[styles.input, styles.flex1]}
                  placeholder={`Tulis pesan sebagai ${senderRole}...`}
                  placeholderTextColor={colors.textMuted}
                  value={chatInput}
                  onChangeText={setChatInput}
                />
                <Pressable style={styles.sendChatBtn} onPress={handleSendText}>
                  <Ionicons
                    name="paper-plane-outline"
                    size={18}
                    color={accentTextColor}
                  />
                  <Text style={styles.btnText}>Kirim</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function createRoomStyles(colors: ThemeColors, accentTextColor: string) {
  return StyleSheet.create({
    flex: { flex: 1 },
    safeArea: { flex: 1 },
    container: {
      width: "100%",
      maxWidth: 640,
      alignSelf: "center",
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 24,
      gap: 16,
    },
    roomHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    roomHeading: { flex: 1, minWidth: 0 },
    backBtn: {
      width: 48,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      backgroundColor: colors.inputBg,
    },
    themeBtn: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingHorizontal: 8,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    themeText: { color: colors.text, fontSize: 13, fontWeight: "600" },
    logoutBtn: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.surface,
    },
    logoutText: { color: colors.danger, fontSize: 13, fontWeight: "600" },
    roomTitle: {
      color: colors.text,
      fontSize: 17,
      lineHeight: 22,
      fontWeight: "700",
    },
    roomSub: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
      marginTop: 2,
    },
    tabs: {
      flexDirection: "row",
      gap: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tab: {
      flex: 1,
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingHorizontal: 2,
      paddingBottom: 9,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
      marginBottom: -1,
    },
    tabActive: { borderBottomColor: colors.accent },
    tabText: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: "500",
      flexShrink: 1,
    },
    tabTextActive: { color: colors.text, fontWeight: "700" },
    gap12: { gap: 12 },
    card: {
      backgroundColor: colors.surface,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "700",
      flexShrink: 1,
    },
    orderHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    deleteAllBtn: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.danger,
    },
    deleteAllText: {
      color: colors.danger,
      fontSize: 12,
      fontWeight: "600",
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    emptyTextCenter: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 21,
      textAlign: "center",
      paddingVertical: 20,
    },
    purchaseRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    purchaseItem: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "600",
      flexShrink: 1,
    },
    serviceRow: { flexDirection: "row", gap: 8 },
    chip: {
      flex: 1,
      minHeight: 50,
      flexDirection: "row",
      justifyContent: "center",
      gap: 5,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      backgroundColor: colors.inputBg,
    },
    chipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    chipText: { color: colors.text, fontSize: 13, fontWeight: "600" },
    chipTextActive: { color: accentTextColor },
    primaryBtn: {
      minHeight: 52,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.accent,
      borderRadius: 12,
      alignItems: "center",
      paddingHorizontal: 14,
    },
    sendDocBtn: {
      minHeight: 48,
      flexDirection: "row",
      justifyContent: "center",
      gap: 7,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 12,
      alignItems: "center",
    },
    disabledBtn: { backgroundColor: colors.inputBg },
    btnText: {
      color: accentTextColor,
      fontSize: 14,
      fontWeight: "700",
    },
    sendDocText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: "700",
    },
    disabledBtnText: { color: colors.textMuted },
    pickedBox: {
      backgroundColor: colors.inputBg,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    bold: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "600",
      flex: 1,
    },
    meta: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
    statusText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "600",
    },
    timeText: { color: colors.textMuted, fontSize: 12, marginLeft: 8 },
    timeTextMine: { color: accentTextColor },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    sender: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexShrink: 1,
    },
    rowGap: { flexDirection: "row", gap: 8, marginTop: 4 },
    smallPrimary: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.accent,
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    smallTeal: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    smallBtnText: {
      color: accentTextColor,
      fontSize: 12,
      fontWeight: "700",
    },
    smallCompleteText: {
      color: colors.accent,
      fontSize: 12,
      fontWeight: "700",
    },
    smallDelete: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.danger,
      paddingHorizontal: 10,
      borderRadius: 10,
    },
    smallDeleteText: {
      color: colors.danger,
      fontSize: 12,
      fontWeight: "600",
    },
    itemName: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "700",
      flexShrink: 1,
    },
    stockText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "600",
    },
    qtyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    qtyBtn: {
      width: 48,
      height: 48,
      borderRadius: 10,
      backgroundColor: colors.inputBg,
      alignItems: "center",
      justifyContent: "center",
    },
    qtyBtnText: { fontSize: 18, fontWeight: "600", color: colors.text },
    restockBtn: {
      flex: 1,
      minHeight: 48,
      flexDirection: "row",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      alignItems: "center",
    },
    restockText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "600",
    },
    apiLoadBtn: {
      minHeight: 38,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    apiLoadText: {
      color: colors.accent,
      fontSize: 12,
      fontWeight: "700",
    },
    apiStateBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 8,
    },
    apiErrorText: {
      color: colors.danger,
      fontSize: 13,
      lineHeight: 19,
      fontWeight: "600",
    },
    recordBtn: {
      minHeight: 50,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.accent,
      borderRadius: 12,
      alignItems: "center",
    },
    stopBtn: {
      minHeight: 50,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: 12,
      alignItems: "center",
    },
    stopText: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: "700",
    },
    chatComposer: { flexDirection: "row", gap: 8, alignItems: "center" },
    flex1: { flex: 1 },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
      backgroundColor: colors.inputBg,
    },
    sendChatBtn: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.accent,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    chatTimeline: { gap: 10 },
    bubble: {
      maxWidth: "82%",
      padding: 12,
      borderRadius: 16,
      gap: 6,
    },
    bubbleMine: {
      alignSelf: "flex-end",
      backgroundColor: colors.accent,
      borderBottomRightRadius: 4,
    },
    bubbleOther: {
      alignSelf: "flex-start",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderBottomLeftRadius: 4,
    },
    bubbleSender: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.text,
    },
    chatBody: {
      fontSize: 14,
      color: colors.text,
      lineHeight: 20,
    },
    textMine: { color: accentTextColor },
    playBtn: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      alignSelf: "flex-start",
    },
    playText: { color: colors.text, fontSize: 13, fontWeight: "600" },
    playTextMine: { color: colors.text },
  });
}
