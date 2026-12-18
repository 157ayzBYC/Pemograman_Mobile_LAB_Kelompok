import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Redirect, Slot, Stack, useSegments } from "expo-router";
import { ActivityIndicator, useColorScheme, View } from "react-native";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { FotocopyProvider } from "../context/FotocopyContext"; // sesuaikan path jika berbeda

function RootNavigationGuard() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#0f172a",
        }}
      >
        <ActivityIndicator size="large" color="#38bdf8" />
      </View>
    );
  }

  const inAuthGroup = segments[0] === "(auth)";

  if (!user && !inAuthGroup) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user && inAuthGroup) {
    return <Redirect href="/(app)" />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#1E293B" },
        headerTintColor: "#F8FAFC",
        headerTitleStyle: { fontWeight: "700" },
      }}
    >
      <Slot />
      <Stack.Screen name="index" options={{ title: "Fotocopy Online" }} />
      <Stack.Screen name="client-home" options={{ title: "Beranda Client" }} />
      <Stack.Screen name="admin-home" options={{ title: "Beranda Admin" }} />
      <Stack.Screen name="client-room" options={{ title: "Room Chat" }} />
      <Stack.Screen name="extra" options={{ title: "Halaman Baru" }} />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <FotocopyProvider>
          <RootNavigationGuard />
        </FotocopyProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
