
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useColorScheme } from "react-native";
import { useEffect, useRef } from "react";

import { FotocopyProvider } from "@/context/fotocopy-context";
import { configureNotifications } from "@/lib/notifications";

function NotificationHandler() {
  const router = useRouter();
  const lastResponseId = useRef<string | null>(null);

  useEffect(() => {
    configureNotifications().catch(console.log);

    function openFromNotification(
      response: Notifications.NotificationResponse,
    ) {
      const request = response.notification.request;
      const data = request.content.data as {
        screen?: string;
        clientId?: string;
      };

      if (lastResponseId.current === request.identifier) return;
      lastResponseId.current = request.identifier;

      if (data.screen === "/client-room" && data.clientId) {
        router.push({
          pathname: "/client-room",
          params: { clientId: String(data.clientId) },
        });
      } else if (data.screen === "/notification") {
        router.push("/notification");
      }
    }

    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        openFromNotification,
      );

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) openFromNotification(response);
    });

    return () => subscription.remove();
  }, [router]);

  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <FotocopyProvider>
        <NotificationHandler />

        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "#1E293B" },
            headerTintColor: "#F8FAFC",
            headerTitleStyle: { fontWeight: "700" },
          }}
        >
          <Stack.Screen name="index" options={{ title: "Fotocopy Online" }} />
          <Stack.Screen
            name="client-home"
            options={{ title: "Beranda Client" }}
          />
          <Stack.Screen
            name="admin-home"
            options={{ title: "Beranda Admin" }}
          />
          <Stack.Screen name="client-room" options={{ title: "Room Chat" }} />
        </Stack>
      </FotocopyProvider>
    </ThemeProvider>
  );
}
