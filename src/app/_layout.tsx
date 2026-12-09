import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";

import { FotocopyProvider } from "@/context/fotocopy-context";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <FotocopyProvider>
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
