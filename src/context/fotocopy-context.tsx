import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { sendAppNotification } from "../utils/notifications";

export type UserRole = "Client" | "Admin";
export type ServiceType = "Print" | "Scan" | "Fotocopy";

export interface ClientAccount {
  id: string;
  name: string;
  phoneOrNim: string;
}

export interface AtkItem {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export interface AtkPurchaseRecord {
  id: string;
  clientId: string;
  clientName: string;
  itemId: string;
  itemName: string;
  qty: number;
  totalPrice: number;
  timeLabel: string;
}

export interface DocumentOrder {
  id: string;
  supabaseId?: string;
  clientId: string;
  clientName: string;
  serviceType: ServiceType;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  note: string;
  status: "Menunggu Diproses" | "Sedang Dikerjakan" | "Selesai";
  createdAt: string;
}

export interface VoiceNoteItem {
  id: string;
  clientId: string;
  sender: UserRole;
  senderName: string;
  uri: string;
  timeLabel: string;
}

export interface TextChatItem {
  id: string;
  clientId: string;
  sender: UserRole;
  senderName: string;
  text: string;
  timeLabel: string;
}

export interface SessionPermissions {
  doc: boolean;
  mic: boolean;
  keyboard: boolean;
}

interface FotocopyContextValue {
  currentRole: UserRole | null;
  activeClientId: string;
  userName: string;
  clientAccounts: ClientAccount[];
  registerClientAccount: (
    name: string,
    phoneOrNim: string,
    customId?: string,
  ) => { ok: boolean; message: string; account?: ClientAccount };
  loginAsClient: (clientId: string) => void;
  loginAsAdmin: (adminName?: string) => void;
  logout: () => void;

  sessionPerms: SessionPermissions;
  setSessionPerm: (key: keyof SessionPermissions, granted: boolean) => void;

  atkItems: AtkItem[];
  atkPurchases: AtkPurchaseRecord[];
  buyAtkItem: (id: string, qty: number) => { ok: boolean; message: string };
  restockAtkItem: (id: string, addQty: number) => void;

  orders: DocumentOrder[];
  submitDocumentOrder: (
    order: Omit<DocumentOrder, "id" | "status" | "createdAt">,
  ) => void;
  deleteOrder: (orderId: string) => Promise<void>;
  clearAllOrders: (clientId?: string) => Promise<void>;
  updateOrderStatus: (id: string, status: DocumentOrder["status"]) => void;

  voiceNotes: VoiceNoteItem[];
  addVoiceNote: (clientId: string, sender: UserRole, uri: string) => void;

  textChats: TextChatItem[];
  addTextChat: (clientId: string, sender: UserRole, text: string) => void;
}

const STORAGE_KEY = "@fotocopy_app_state_v1";

const INITIAL_CLIENTS: ClientAccount[] = [
  { id: "cli-1", name: "Budi Santoso", phoneOrNim: "0812-3456-7801" },
  { id: "cli-2", name: "Sari Wulandari", phoneOrNim: "0812-3456-7802" },
];

const INITIAL_ATK: AtkItem[] = [
  { id: "atk-1", name: "Pensil 2B", price: 3000, stock: 25 },
  { id: "atk-2", name: "Pulpen Hitam", price: 4000, stock: 30 },
  { id: "atk-3", name: "Kertas HVS A4 (100 lbr)", price: 18000, stock: 12 },
  { id: "atk-4", name: "Map Folio Plastik", price: 3500, stock: 18 },
];

const INITIAL_PURCHASES: AtkPurchaseRecord[] = [
  {
    id: "pur-init-1",
    clientId: "cli-1",
    clientName: "Budi Santoso",
    itemId: "atk-1",
    itemName: "Pensil 2B",
    qty: 2,
    totalPrice: 6000,
    timeLabel: "08:20",
  },
];

const INITIAL_ORDERS: DocumentOrder[] = [
  {
    id: "ord-init-1",
    clientId: "cli-1",
    clientName: "Budi Santoso",
    serviceType: "Print",
    fileName: "Laporan_Bab1_Bab3.pdf",
    mimeType: "application/pdf",
    sizeLabel: "640.50 KB",
    note: "A4 • Hitam Putih • 2 Rangkap",
    status: "Menunggu Diproses",
    createdAt: "08:15",
  },
];

const EMPTY_PERMS: SessionPermissions = {
  doc: false,
  mic: false,
  keyboard: false,
};

const FALLBACK_CONTEXT: FotocopyContextValue = {
  currentRole: null,
  activeClientId: "cli-1",
  userName: "",
  clientAccounts: INITIAL_CLIENTS,
  registerClientAccount: () => ({ ok: false, message: "Context belum siap." }),
  loginAsClient: () => {},
  loginAsAdmin: () => {},
  logout: () => {},
  sessionPerms: EMPTY_PERMS,
  setSessionPerm: () => {},
  atkItems: INITIAL_ATK,
  atkPurchases: INITIAL_PURCHASES,
  buyAtkItem: () => ({ ok: false, message: "Context belum siap." }),
  restockAtkItem: () => {},
  orders: INITIAL_ORDERS,
  submitDocumentOrder: () => {},
  deleteOrder: async () => {},
  clearAllOrders: async () => {},
  updateOrderStatus: () => {},
  voiceNotes: [],
  addVoiceNote: () => {},
  textChats: [],
  addTextChat: () => {},
};

const FotocopyContext = createContext<FotocopyContextValue | null>(null);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string | undefined | null): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

async function getAuthenticatedUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

function mapOrderStatusToSupabase(status: DocumentOrder["status"]): string {
  return status === "Selesai" ? "COMPLETED" : "PROCESSING";
}

function formatNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}`;
}

export function FotocopyProvider({ children }: { children: React.ReactNode }) {
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [clientAccounts, setClientAccounts] =
    useState<ClientAccount[]>(INITIAL_CLIENTS);
  const [activeClientId, setActiveClientId] = useState<string>(
    INITIAL_CLIENTS[0].id,
  );
  const [activeAdminName, setActiveAdminName] =
    useState<string>("Admin Fotocopy");
  const [userName, setUserName] = useState<string>("");

  const [sessionPerms, setSessionPerms] =
    useState<SessionPermissions>(EMPTY_PERMS);

  const [atkItems, setAtkItems] = useState<AtkItem[]>(INITIAL_ATK);
  const [atkPurchases, setAtkPurchases] =
    useState<AtkPurchaseRecord[]>(INITIAL_PURCHASES);
  const [orders, setOrders] = useState<DocumentOrder[]>(INITIAL_ORDERS);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNoteItem[]>([]);
  const [textChats, setTextChats] = useState<TextChatItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Load data tersimpan saat aplikasi dibuka
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.clientAccounts))
            setClientAccounts(parsed.clientAccounts);
          if (Array.isArray(parsed.atkItems)) setAtkItems(parsed.atkItems);
          if (Array.isArray(parsed.atkPurchases))
            setAtkPurchases(parsed.atkPurchases);
          if (Array.isArray(parsed.orders)) setOrders(parsed.orders);
          if (Array.isArray(parsed.voiceNotes))
            setVoiceNotes(parsed.voiceNotes);
          if (Array.isArray(parsed.textChats)) setTextChats(parsed.textChats);
          if (typeof parsed.activeAdminName === "string" && parsed.activeAdminName.trim())
            setActiveAdminName(parsed.activeAdminName);
        }
      } catch (err) {
        console.log("ERROR LOAD STORAGE:", err);
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  // Simpan otomatis setiap ada perubahan data
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        clientAccounts,
        atkItems,
        atkPurchases,
        orders,
        voiceNotes,
        textChats,
        activeAdminName,
      }),
    ).catch((err) => console.log("ERROR SAVE STORAGE:", err));
  }, [
    hydrated,
    clientAccounts,
    atkItems,
    atkPurchases,
    orders,
    voiceNotes,
    textChats,
    activeAdminName,
  ]);

  function resetSessionPermissions() {
    setSessionPerms({ doc: false, mic: false, keyboard: false });
  }

  function setSessionPerm(key: keyof SessionPermissions, granted: boolean) {
    setSessionPerms((prev) => ({ ...prev, [key]: granted }));
  }

  function registerClientAccount(
    name: string,
    phoneOrNim: string,
    customId?: string,
  ): { ok: boolean; message: string; account?: ClientAccount } {
    const cleanName = name.trim();
    const cleanContact = phoneOrNim.trim();
    if (!cleanName) {
      return { ok: false, message: "Nama akun Client wajib diisi." };
    }

    const newAccount: ClientAccount = {
      id: customId?.trim() || `cli-${Date.now()}`,
      name: cleanName,
      phoneOrNim: cleanContact || "Akun Baru",
    };

    resetSessionPermissions();
    setClientAccounts((prev) => [...prev, newAccount]);
    setActiveClientId(newAccount.id);
    setCurrentRole("Client");
    setUserName(newAccount.name);

    return {
      ok: true,
      message: `Akun Client "${newAccount.name}" berhasil didaftarkan.`,
      account: newAccount,
    };
  }

  function loginAsClient(clientId: string) {
    const target = clientAccounts.find((c) => c.id === clientId);
    resetSessionPermissions();
    setCurrentRole("Client");
    setActiveClientId(target?.id ?? clientId);
    setUserName(target?.name ?? "Client");
  }

  function loginAsAdmin(adminName?: string) {
    const resolvedName =
      adminName?.trim() || activeAdminName || "Admin Fotocopy";
    resetSessionPermissions();
    setCurrentRole("Admin");
    setActiveAdminName(resolvedName);
    setUserName(resolvedName);
  }

  function logout() {
    resetSessionPermissions();
    setCurrentRole(null);
    setUserName("");
    setActiveAdminName("Admin Fotocopy");
  }

  function buyAtkItem(
    id: string,
    qty: number,
  ): { ok: boolean; message: string } {
    const target = atkItems.find((item) => item.id === id);
    if (!target) {
      return { ok: false, message: "Barang ATK tidak ditemukan." };
    }
    if (qty <= 0) {
      return { ok: false, message: "Jumlah pembelian minimal 1." };
    }
    if (target.stock < qty) {
      return {
        ok: false,
        message: `Stok ${target.name} tidak cukup (sisa ${target.stock}).`,
      };
    }

    const clientObj = clientAccounts.find((c) => c.id === activeClientId);
    const buyerName = clientObj?.name || userName || "Client";

    setAtkItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, stock: item.stock - qty } : item,
      ),
    );

    const record: AtkPurchaseRecord = {
      id: `pur-${Date.now()}`,
      clientId: activeClientId,
      clientName: buyerName,
      itemId: target.id,
      itemName: target.name,
      qty,
      totalPrice: target.price * qty,
      timeLabel: formatNowTime(),
    };

    setAtkPurchases((prev) => [record, ...prev]);

    void (async () => {
      try {
        const authUserId = await getAuthenticatedUserId();
        if (!authUserId) {
          console.log("[Supabase] ATK order skipped: belum login Supabase");
          return;
        }

        const { error } = await supabase.from("orders").insert({
          user_id: authUserId,
          customer_name: buyerName,
          paper_type: `${target.name} (${qty}x)`,
          color_mode: "ATK",
          pages: qty,
          total_price: target.price * qty,
          status: "PROCESSING",
          file_path: `ATK: ${target.name}`,
          order_type: "ATK",
        });

        if (error) {
          console.log(
            "[Supabase] ATK order insert failed:",
            error.message,
            error.details ?? "",
          );
        } else {
          console.log("[Supabase] ATK order insert succeeded");
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.log("[Supabase] ATK order insert failed:", message);
      }
    })();

    if (currentRole === "Client" || currentRole === null) {
      void sendAppNotification(
        `Pesanan ATK dari ${buyerName}`,
        `${qty}x ${target.name} (Rp ${(target.price * qty).toLocaleString("id-ID")})`,
        {
          screen: "/client-room",
          targetRole: "Admin",
          clientId: activeClientId,
          tab: "atk",
          adminName: activeAdminName,
        },
      );
    }

    return {
      ok: true,
      message: `Berhasil membeli ${qty}x ${target.name}. Tercatat di riwayat pembelian Admin.`,
    };
  }

  function restockAtkItem(id: string, addQty: number) {
    if (addQty <= 0) return;
    setAtkItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, stock: item.stock + addQty } : item,
      ),
    );
  }

  async function submitDocumentOrder(
    order: Omit<DocumentOrder, "id" | "status" | "createdAt">,
  ) {
    const newOrder: DocumentOrder = {
      ...order,
      id: `ord-${Date.now()}`,
      status: "Menunggu Diproses",
      createdAt: formatNowTime(),
    };

    const noteParts = order.note.split("•").map((part) => part.trim());
    const colorMode = /warna|color/i.test(order.note)
      ? "Warna"
      : "Hitam Putih";
    const pagesMatch = order.note.match(/(\d+)\s*(?:lbr|lembar|hal|halaman)/i);
    const pages = pagesMatch ? Math.max(1, Number(pagesMatch[1])) : 1;
    const pricePerPage = colorMode === "Warna" ? 1500 : 500;
    const totalPrice = pages * pricePerPage;
    let supabaseId: string | undefined;

    try {
      const authUserId = await getAuthenticatedUserId();
      if (!authUserId) {
        console.log("[Supabase] orders insert skipped: belum login Supabase");
      } else {
        const { data: inserted, error } = await supabase
          .from("orders")
          .insert({
            user_id: authUserId,
            customer_name: order.clientName,
            paper_type: noteParts[0] || "A4",
            color_mode: colorMode,
            pages,
            total_price: totalPrice,
            status: "PROCESSING",
            file_path: order.fileName,
            order_type: order.serviceType.toUpperCase(),
          })
          .select("id")
          .single();

        if (error) {
          console.log(
            "[Supabase] orders insert failed:",
            error.message,
            error.details ?? "",
          );
        } else {
          supabaseId = inserted?.id;
          console.log("[Supabase] orders insert succeeded:", supabaseId);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("[Supabase] orders insert failed:", message);
    }

    const orderToSave: DocumentOrder = supabaseId
      ? { ...newOrder, supabaseId }
      : newOrder;
    setOrders((prev) => [orderToSave, ...prev]);
    if (currentRole !== "Admin") {
      void sendAppNotification(
        `Dokumen Baru dari ${order.clientName}`,
        `[${order.serviceType}] ${order.fileName}`,
        {
          screen: "/client-room",
          targetRole: "Admin",
          clientId: order.clientId,
          tab: "dokumen",
          adminName: activeAdminName,
        },
      );
    }
  }

  async function deleteOrder(orderId: string) {
    const target = orders.find((order) => order.id === orderId);
    setOrders((prev) => prev.filter((order) => order.id !== orderId));

    const remoteId = target?.supabaseId ?? (isUuid(orderId) ? orderId : null);
    if (!remoteId) return;

    try {
      const { error } = await supabase
        .from("orders")
        .delete()
        .eq("id", remoteId);

      if (error) {
        console.log("[Supabase] orders delete failed:", error.message);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("[Supabase] orders delete failed:", message);
    }
  }

  async function clearAllOrders(clientId?: string) {
    const ordersToDelete = clientId
      ? orders.filter((order) => order.clientId === clientId)
      : orders;
    const orderIds = ordersToDelete.map((order) => order.id);
    const remoteIds = ordersToDelete
      .map((order) => order.supabaseId ?? (isUuid(order.id) ? order.id : null))
      .filter((id): id is string => Boolean(id));

    setOrders((prev) => prev.filter((order) => !orderIds.includes(order.id)));
    if (remoteIds.length === 0) return;

    try {
      const { error } = await supabase
        .from("orders")
        .delete()
        .in("id", remoteIds);

      if (error) {
        console.log("[Supabase] orders delete failed:", error.message);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("[Supabase] orders delete failed:", message);
    }
  }

  function updateOrderStatus(id: string, status: DocumentOrder["status"]) {
    const existingOrder = orders.find((order) => order.id === id);
    setOrders((prev) =>
      prev.map((ord) => (ord.id === id ? { ...ord, status } : ord)),
    );

    const remoteId =
      existingOrder?.supabaseId ?? (isUuid(id) ? id : null);
    if (remoteId && existingOrder && existingOrder.status !== status) {
      void (async () => {
        try {
          const { error } = await supabase
            .from("orders")
            .update({ status: mapOrderStatusToSupabase(status) })
            .eq("id", remoteId);

          if (error) {
            console.log("[Supabase] orders update failed:", error.message);
          } else {
            console.log("[Supabase] orders update succeeded");
          }
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          console.log("[Supabase] orders update failed:", message);
        }
      })();
    }

    if (
      currentRole === "Admin" &&
      existingOrder &&
      existingOrder.status !== status
    ) {
      const title =
        status === "Selesai"
          ? "Pesanan Selesai"
          : "Status Pesanan Diperbarui";
      const body =
        status === "Selesai"
          ? `[${existingOrder.serviceType}] ${existingOrder.fileName} sudah selesai diproses.`
          : `[${existingOrder.serviceType}] ${existingOrder.fileName} sekarang berstatus ${status}.`;

      void sendAppNotification(title, body, {
        screen: "/client-room",
        targetRole: "Client",
        clientId: existingOrder.clientId,
        tab: "dokumen",
        adminName: userName || activeAdminName,
      });
    }
  }

  async function addVoiceNote(
    clientId: string,
    sender: UserRole,
    uri: string,
  ) {
    const clientObj = clientAccounts.find((c) => c.id === clientId);
    const senderLabel =
      sender === "Admin"
        ? userName || "Admin Fotocopy"
        : clientObj?.name || userName || "Client";

    const entry: VoiceNoteItem = {
      id: `vn-${Date.now()}`,
      clientId,
      sender,
      senderName: senderLabel,
      uri,
      timeLabel: formatNowTime(),
    };

    try {
      const authUserId = await getAuthenticatedUserId();
      if (!authUserId) {
        console.log(
          "[Supabase] chat_messages (voice) skipped: belum login Supabase",
        );
      } else {
        const targetClientUuid = isUuid(clientId) ? clientId : authUserId;
        const { error } = await supabase.from("chat_messages").insert({
          client_id: targetClientUuid,
          sender_id: authUserId,
          sender_role: sender === "Admin" ? "admin" : "client",
          message: `[VOICE]${uri}`,
        });

        if (error) {
          console.log(
            "[Supabase] chat_messages (voice) insert failed:",
            error.message,
            error.details ?? "",
          );
        } else {
          console.log("[Supabase] chat_messages (voice) insert succeeded");
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("[Supabase] chat_messages (voice) insert failed:", message);
    }

    setVoiceNotes((prev) => [...prev, entry]);

    const targetRole: UserRole = sender === "Admin" ? "Client" : "Admin";
    void sendAppNotification(
      `Voice Note Baru dari ${senderLabel}`,
      "Ketuk untuk mendengarkan voice note.",
      {
        screen: "/client-room",
        targetRole,
        clientId,
        tab: "chat",
        adminName: sender === "Admin" ? senderLabel : activeAdminName,
      },
    );
  }

  async function addTextChat(clientId: string, sender: UserRole, text: string) {
    const clean = text.trim();
    if (!clean) return;
    const clientObj = clientAccounts.find((c) => c.id === clientId);
    const senderLabel =
      sender === "Admin"
        ? userName || "Admin Fotocopy"
        : clientObj?.name || userName || "Client";

    const msg: TextChatItem = {
      id: `txt-${Date.now()}`,
      clientId,
      sender,
      senderName: senderLabel,
      text: clean,
      timeLabel: formatNowTime(),
    };

    try {
      const authUserId = await getAuthenticatedUserId();
      if (!authUserId) {
        console.log(
          "[Supabase] chat_messages (text) skipped: belum login Supabase",
        );
      } else {
        const targetClientUuid = isUuid(clientId) ? clientId : authUserId;
        const { error } = await supabase.from("chat_messages").insert({
          client_id: targetClientUuid,
          sender_id: authUserId,
          sender_role: sender === "Admin" ? "admin" : "client",
          message: clean,
        });

        if (error) {
          console.log(
            "[Supabase] chat_messages (text) insert failed:",
            error.message,
            error.details ?? "",
          );
        } else {
          console.log("[Supabase] chat_messages (text) insert succeeded");
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("[Supabase] chat_messages (text) insert failed:", message);
    }

    setTextChats((prev) => [...prev, msg]);

    const targetRole: UserRole = sender === "Admin" ? "Client" : "Admin";
    void sendAppNotification(`Pesan Baru dari ${senderLabel}`, clean, {
      screen: "/client-room",
      targetRole,
      clientId,
      tab: "chat",
      adminName: sender === "Admin" ? senderLabel : activeAdminName,
    });
  }

  return (
    <FotocopyContext.Provider
      value={{
        currentRole,
        activeClientId,
        userName,
        clientAccounts,
        registerClientAccount,
        loginAsClient,
        loginAsAdmin,
        logout,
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
      }}
    >
      {children}
    </FotocopyContext.Provider>
  );
}

export function useFotocopy() {
  const ctx = useContext(FotocopyContext);
  return ctx ?? FALLBACK_CONTEXT;
}
