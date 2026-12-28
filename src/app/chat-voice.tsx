import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { router, useLocalSearchParams } from "expo-router";
import { ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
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
  TextChatItem,
  useFotocopy,
  UserRole,
  VoiceNoteItem,
} from "@/context/fotocopy-context";

type TimelineItem =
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
  const player = useAudioPlayer(item.uri);
  const status = useAudioPlayerStatus(player);
  const isCurrentPlaying = activeUri === item.uri && status.playing;

  async function handleTogglePlay() {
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
      <Text style={[styles.senderTag, isMine && styles.senderTagMine]}>
        {item.sender} • {item.senderName}
      </Text>

      <Pressable
        style={[styles.playButton, isMine && styles.playButtonMine]}
        onPress={handleTogglePlay}
      >
        <Text
          style={[styles.playButtonText, isMine && styles.playButtonTextMine]}
        >
          {isCurrentPlaying ? "⏸ Jeda Voice Note" : "▶ Putar Voice Note"}
        </Text>
      </Pressable>

      <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
        {item.timeLabel}
      </Text>
    </View>
  );
}

export default function ChatVoiceScreen() {
  const params = useLocalSearchParams<{ clientId?: string }>();
  const {
    currentRole,
    activeClientId,
    clientAccounts,
    voiceNotes,
    addVoiceNote,
    textChats,
    addTextChat,
    logout: logoutFotocopy,
  } = useFotocopy();
  const { logout: logoutAuth } = useAuth();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const effectiveRole: UserRole = currentRole ?? "Client";

  const [selectedRoomClientId, setSelectedRoomClientId] = useState<string>(
    params.clientId || activeClientId || clientAccounts[0]?.id || "cli-1",
  );
  const [previousClientId, setPreviousClientId] = useState(params.clientId);
  const [draftText, setDraftText] = useState("");
  const [activeUri, setActiveUri] = useState<string | null>(null);
  const [hasMicPermission, setHasMicPermission] = useState<boolean>(false);

  if (params.clientId !== previousClientId) {
    setPreviousClientId(params.clientId);
    if (params.clientId) setSelectedRoomClientId(params.clientId);
    else if (activeClientId && currentRole !== "Admin") {
      setSelectedRoomClientId(activeClientId);
    }
  }

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const activeRoomClient =
    clientAccounts.find((c) => c.id === selectedRoomClientId) ??
    clientAccounts[0];

  const timeline = useMemo<TimelineItem[]>(() => {
    const roomTexts: TimelineItem[] = textChats
      .filter((m) => m.clientId === selectedRoomClientId)
      .map((data, idx) => ({
        kind: "text",
        createdAt: Number(data.id.replace(/\D/g, "")) || idx,
        data,
      }));

    const roomVoices: TimelineItem[] = voiceNotes
      .filter((v) => v.clientId === selectedRoomClientId)
      .map((data, idx) => ({
        kind: "voice",
        createdAt: Number(data.id.replace(/\D/g, "")) || idx,
        data,
      }));

    return [...roomTexts, ...roomVoices].sort(
      (a, b) => a.createdAt - b.createdAt,
    );
  }, [textChats, voiceNotes, selectedRoomClientId]);

  useEffect(() => {
    (async () => {
      try {
        const perm = await AudioModule.getRecordingPermissionsAsync();
        setHasMicPermission(perm.granted);
      } catch (err) {
        console.log("ERROR CHECK MIC PERM:", err);
        setHasMicPermission(false);
      }
    })();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [timeline.length]);

  function handleBack() {
    router.replace(effectiveRole === "Admin" ? "/admin-home" : "/client-home");
  }

  function handleLogout() {
    logoutFotocopy();
    void logoutAuth().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert("Gagal Keluar", message);
    });
    router.replace("/");
  }

  function handleSendText() {
    const trimmed = draftText.trim();
    if (!trimmed) return;

    addTextChat(selectedRoomClientId, effectiveRole, trimmed);
    setDraftText("");
  }

  async function ensureMicPermission(): Promise<boolean> {
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    setHasMicPermission(perm.granted);
    if (!perm.granted) {
      Alert.alert(
        "Izin Mikrofon Ditolak",
        "Aktifkan izin mikrofon di pengaturan HP agar bisa mengirim voice note.",
      );
      return false;
    }
    return true;
  }

  async function startRecording() {
    try {
      const allowed = await ensureMicPermission();
      if (!allowed) return;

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

  async function stopAndSendRecording() {
    try {
      await recorder.stop();
      const recordedUri = recorder.uri;

      if (!recordedUri) {
        Alert.alert("Kosong", "URI rekaman tidak ditemukan.");
        return;
      }

      addVoiceNote(selectedRoomClientId, effectiveRole, recordedUri);
    } catch (err) {
      console.log("ERROR STOP RECORD:", err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Gagal Menghentikan", message);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={90}
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Kembali ke ${effectiveRole === "Admin" ? "halaman Admin" : "halaman Client"}`}
                style={styles.backBtn}
                onPress={handleBack}
              >
                <Text style={styles.backBtnText}>←</Text>
              </Pressable>
              <View>
                <Text style={styles.title}>
                  {activeRoomClient?.name ?? "Client"}
                </Text>
                <Text style={styles.subtitle}>
                  Room DM • Aktif sebagai {effectiveRole}
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <View
                style={[
                  styles.micBadge,
                  hasMicPermission ? styles.micBadgeOk : styles.micBadgeNo,
                ]}
              >
                <Text style={styles.micBadgeText}>
                  {hasMicPermission ? "Mic Aktif" : "Mic Belum"}
                </Text>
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
          </View>

          {effectiveRole === "Admin" && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.roomChips}
            >
              {clientAccounts.map((cli) => {
                const active = cli.id === selectedRoomClientId;
                return (
                  <Pressable
                    key={cli.id}
                    style={[styles.roomChip, active && styles.roomChipActive]}
                    onPress={() => setSelectedRoomClientId(cli.id)}
                  >
                    <Text
                      style={[
                        styles.roomChipText,
                        active && styles.roomChipTextActive,
                      ]}
                    >
                      {cli.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.chatArea}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: true })
          }
        >
          {timeline.length === 0 ? (
            <Text style={styles.emptyText}>
              Belum ada pesan di room {activeRoomClient?.name}. Ketik pesan atau
              tekan tombol mikrofon di bawah.
            </Text>
          ) : (
            timeline.map((entry) => {
              const isMine = entry.data.sender === effectiveRole;

              if (entry.kind === "voice") {
                return (
                  <VoiceBubble
                    key={entry.data.id}
                    item={entry.data}
                    isMine={isMine}
                    activeUri={activeUri}
                    onSelectPlay={(uri) => setActiveUri(uri)}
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
                  <Text
                    style={[styles.senderTag, isMine && styles.senderTagMine]}
                  >
                    {entry.data.sender} • {entry.data.senderName}
                  </Text>
                  <Text
                    style={[
                      styles.messageText,
                      isMine && styles.messageTextMine,
                    ]}
                  >
                    {entry.data.text}
                  </Text>
                  <Text
                    style={[styles.timeText, isMine && styles.timeTextMine]}
                  >
                    {entry.data.timeLabel}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            placeholder={
              recorderState.isRecording
                ? "Sedang merekam voice note..."
                : `Tulis pesan sebagai ${effectiveRole}...`
            }
            placeholderTextColor="#94A3B8"
            value={draftText}
            onChangeText={setDraftText}
            editable={!recorderState.isRecording}
            multiline
          />

          {recorderState.isRecording ? (
            <Pressable style={styles.stopBtn} onPress={stopAndSendRecording}>
              <Text style={styles.composerBtnText}>⏹</Text>
            </Pressable>
          ) : draftText.trim().length > 0 ? (
            <Pressable style={styles.sendBtn} onPress={handleSendText}>
              <Text style={styles.composerBtnText}>Kirim</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.micBtn} onPress={startRecording}>
              <Text style={styles.composerBtnText}>🎙</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    gap: 10,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  backBtnText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  title: { fontSize: 17, fontWeight: "800", color: "#0F172A" },
  subtitle: { fontSize: 12, color: "#64748B", marginTop: 1 },
  micBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  micBadgeOk: { backgroundColor: "#DCFCE7" },
  micBadgeNo: { backgroundColor: "#FEE2E2" },
  micBadgeText: { fontSize: 11, fontWeight: "700", color: "#0F172A" },
  logoutBtn: {
    minWidth: 84,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
  },
  logoutText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#B91C1C",
  },
  roomChips: { gap: 8, paddingVertical: 2 },
  roomChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
  },
  roomChipActive: { backgroundColor: "#1E3A8A", borderColor: "#1E3A8A" },
  roomChipText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  roomChipTextActive: { color: "#FFFFFF" },
  chatArea: {
    padding: 16,
    gap: 10,
    flexGrow: 1,
  },
  emptyText: {
    textAlign: "center",
    color: "#64748B",
    fontSize: 13,
    fontStyle: "italic",
    marginTop: 40,
    paddingHorizontal: 20,
  },
  bubble: {
    maxWidth: "80%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 6,
  },
  bubbleMine: {
    alignSelf: "flex-end",
    backgroundColor: "#0F766E",
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderBottomLeftRadius: 4,
  },
  senderTag: { fontSize: 11, fontWeight: "700", color: "#475569" },
  senderTagMine: { color: "#CCFBF1" },
  messageText: { fontSize: 15, color: "#0F172A", lineHeight: 20 },
  messageTextMine: { color: "#FFFFFF" },
  playButton: {
    backgroundColor: "#0F172A",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignSelf: "flex-start",
  },
  playButtonMine: { backgroundColor: "#FFFFFF" },
  playButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  playButtonTextMine: { color: "#0F766E" },
  timeText: {
    fontSize: 10,
    color: "#64748B",
    alignSelf: "flex-end",
  },
  timeTextMine: { color: "#CCFBF1" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: "#F1F5F9",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
  },
  sendBtn: {
    backgroundColor: "#1E3A8A",
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
  },
  micBtn: {
    backgroundColor: "#DC2626",
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
  },
  stopBtn: {
    backgroundColor: "#0F172A",
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
  },
  composerBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
});
