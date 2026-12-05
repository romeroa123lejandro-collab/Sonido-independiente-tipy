import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActivityAction, startActivityAsync } from "expo-intent-launcher";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";
import {
  disableSpeakerRouting,
  enableSpeakerRouting,
  ensureSpeakerRouting,
  getAudioRoutingStatus,
  getActivePlaybackApps,
  getBatteryOptimizationStatus,
  requestBatteryOptimizationExemption,
} from "@/lib/audio-routing";
import type { ActivePlaybackApp } from "@/lib/audio-routing";

const STORAGE_KEY = "sonido_tipy_preferences";

const INITIAL_APPS = [
  { id: "whatsapp", name: "WhatsApp", description: "Notas de voz y llamadas" },
  { id: "telegram", name: "Telegram", description: "Mensajes y notas de voz" },
  { id: "spotify", name: "Spotify", description: "Música multimedia" },
  { id: "youtube", name: "YouTube", description: "Vídeos y música" },
  { id: "jieshuo", name: "Jieshuo", description: "Voz del lector de pantalla" },
];

type Preferences = {
  separationEnabled: boolean;
  preferredApps: string[];
};

const DEFAULT_PREFERENCES: Preferences = {
  separationEnabled: false,
  preferredApps: ["whatsapp", "jieshuo"],
};

export default function HomeScreen() {
  const colors = useColors();
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [isReady, setIsReady] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [isRouting, setIsRouting] = useState(false);
  const [audioStatus, setAudioStatus] = useState("Comprobando salida de audio…");
  const [detectedPlayback, setDetectedPlayback] = useState<ActivePlaybackApp[]>([]);
  const [batteryStatus, setBatteryStatus] = useState("Comprobando batería…");
  const [isAboutVisible, setIsAboutVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!mounted) return;
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as Partial<Preferences>;
            setPreferences({
              separationEnabled: parsed.separationEnabled === true,
              preferredApps: Array.isArray(parsed.preferredApps)
                ? parsed.preferredApps.filter((id): id is string => typeof id === "string")
                : DEFAULT_PREFERENCES.preferredApps,
            });
          } catch {
            setPreferences(DEFAULT_PREFERENCES);
          }
        }
        setIsReady(true);
      })
      .catch(() => setIsReady(true));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)).catch(() => undefined);
  }, [isReady, preferences]);

  useEffect(() => {
    if (!isReady || !preferences.separationEnabled) return;
    ensureSpeakerRouting().then((result) => {
      if (result.currentDevice) setAudioStatus(result.currentDevice);
    });
  }, [isReady, preferences.separationEnabled]);

  useEffect(() => {
    getAudioRoutingStatus().then((status) => {
      if (!status) {
        setAudioStatus("Enrutamiento nativo no disponible");
        return;
      }
      setAudioStatus(status.bluetoothConnected ? "Bluetooth detectado" : "Bluetooth no conectado");
    });
  }, []);

  useEffect(() => {
    const refreshBatteryStatus = () => getBatteryOptimizationStatus().then((status) => {
      if (status) setBatteryStatus(status.ignored ? "Protección activa" : "Android puede limitarla");
      else setBatteryStatus("No disponible en esta vista");
    });
    refreshBatteryStatus();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshBatteryStatus();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let mounted = true;
    const readPlayback = () => {
      getActivePlaybackApps().then((apps) => {
        if (mounted) setDetectedPlayback(apps);
      });
    };
    readPlayback();
    const timer = setInterval(readPlayback, 1500);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!preferences.separationEnabled) return;
    if (!detectedPlayback.some((app) => app.usageLabel === "comunicación")) return;
    ensureSpeakerRouting().then((result) => {
      if (result.ok && result.currentDevice) setAudioStatus(result.currentDevice);
    });
  }, [detectedPlayback, preferences.separationEnabled]);

  const selectedCount = preferences.preferredApps.length;
  const separationLabel = preferences.separationEnabled ? "Preparada" : "Desactivada";
  const separationDescription = preferences.separationEnabled
    ? "Android está intentando mantener la voz de comunicación en el altavoz."
    : "La ruta de comunicación usa la selección normal de Android.";

  const selectedNames = useMemo(
    () => INITIAL_APPS.filter((app) => preferences.preferredApps.includes(app.id)).map((app) => app.name),
    [preferences.preferredApps],
  );

  const toggleSeparation = async () => {
    if (isRouting) return;
    setIsRouting(true);
    setSettingsMessage("");
    const result = preferences.separationEnabled
      ? await disableSpeakerRouting()
      : await enableSpeakerRouting();
    setIsRouting(false);
    setSettingsMessage(result.message);
    if (result.ok) {
      setPreferences((current) => ({
        ...current,
        separationEnabled: !current.separationEnabled,
      }));
      setAudioStatus(result.currentDevice ?? "Ruta de comunicación restablecida");
    }
  };

  const toggleApp = (id: string) => {
    setPreferences((current) => {
      const selected = current.preferredApps.includes(id);
      return {
        ...current,
        preferredApps: selected
          ? current.preferredApps.filter((item) => item !== id)
          : [...current.preferredApps, id],
      };
    });
  };

  const openSystemAudioSettings = async () => {
    setSettingsMessage("");
    if (Platform.OS === "android") {
      try {
        await startActivityAsync(ActivityAction.BLUETOOTH_SETTINGS);
        return;
      } catch {
        try {
          await Linking.openSettings();
          return;
        } catch {
          setSettingsMessage("No se pudieron abrir los ajustes de Android.");
          return;
        }
      }
    }

    if (Platform.OS === "web") {
      setSettingsMessage("En la vista previa web no se pueden abrir los ajustes del teléfono.");
      return;
    }

    Alert.alert("Ajustes del sistema", "Abre Bluetooth y sonido desde los ajustes del dispositivo.");
  };

  const protectInBackground = async () => {
    const result = await requestBatteryOptimizationExemption();
    setSettingsMessage(result.message);
    if (result.ignored) setBatteryStatus("Protección activa");
  };

  const statusText = preferences.separationEnabled
    ? "Configuración activa"
    : "Configuración inactiva";

  return (
    <ScreenContainer containerClassName="bg-[#08141D]" safeAreaClassName="bg-[#08141D]">
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        accessibilityLabel="Pantalla principal de Sonido independiente Tipy"
      >
        <View style={styles.header}>
          <View style={styles.brandMark} accessibilityLabel="Marca de Sonido independiente Tipy">
            <View style={[styles.wave, { backgroundColor: colors.tint, height: 14 }]} />
            <View style={[styles.wave, { backgroundColor: colors.tint, height: 25 }]} />
            <View style={[styles.wave, { backgroundColor: colors.tint, height: 38 }]} />
            <View style={[styles.wave, { backgroundColor: colors.warning, height: 22 }]} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>ETAPA 1 · HONOR X7d</Text>
            <Text style={styles.title}>Sonido independiente</Text>
            <Text style={styles.subtitle}>Control claro para tu audio</Text>
          </View>
        </View>

        <View style={styles.heroCard} accessible accessibilityLabel={`Estado: ${statusText}. ${separationDescription}`}>
          <View style={styles.heroTopLine}>
            <Text style={styles.sectionKicker}>SEPARACIÓN DE AUDIO</Text>
            <View style={[styles.livePill, preferences.separationEnabled && styles.livePillOn]}>
              <View style={[styles.liveDot, preferences.separationEnabled && styles.liveDotOn]} />
              <Text style={styles.liveText}>{preferences.separationEnabled ? "ACTIVA" : "LISTA"}</Text>
            </View>
          </View>
          <Text style={styles.heroTitle}>{separationLabel}</Text>
          <Text style={styles.heroDescription}>{separationDescription}</Text>
          <Pressable
            onPress={toggleSeparation}
            accessibilityRole="switch"
            accessibilityState={{ checked: preferences.separationEnabled }}
            accessibilityLabel={preferences.separationEnabled ? "Desactivar separación de audio" : "Activar separación de audio"}
            accessibilityHint={isRouting ? "Esperando respuesta de Android" : "Cambia la salida de comunicación entre el altavoz y la ruta normal"}
            style={({ pressed }) => [styles.mainButton, preferences.separationEnabled && styles.mainButtonOn, pressed && styles.pressed]}
          >
            <View style={[styles.switchTrack, preferences.separationEnabled && styles.switchTrackOn]}>
              <View style={[styles.switchThumb, preferences.separationEnabled && styles.switchThumbOn]} />
            </View>
            <Text style={styles.mainButtonText}>
              {isRouting ? "Aplicando configuración…" : preferences.separationEnabled ? "Desactivar separación" : "Activar separación"}
            </Text>
          </Pressable>
          <Text style={styles.hintText}>Se controla el canal de comunicación de Android. El resultado depende del HONOR X7d y de MagicOS.</Text>
        </View>

        <View style={styles.statusRow}>
          <StatusCard label="Bluetooth" value={audioStatus} detail="Estado leído desde Android" color={colors.warning} />
          <StatusCard label="Salida" value={preferences.separationEnabled ? "Altavoz" : "Sistema"} detail="Canal de comunicación" color={colors.tint} />
        </View>

        <View
          style={styles.detectorCard}
          accessible
          accessibilityLabel={
            detectedPlayback.length === 0
              ? "Detector experimental. No se detecta audio activo de WhatsApp ni Telegram."
              : `Detector experimental. Audio activo en ${detectedPlayback.map((app) => `${app.appName}, uso ${app.usageLabel}`).join("; ")}.`
          }
        >
          <Text style={styles.detectorTitle}>DETECTOR EXPERIMENTAL</Text>
          <Text style={styles.detectorDescription}>Solo observa audio activo de WhatsApp y Telegram.</Text>
          {detectedPlayback.length === 0 ? (
            <Text style={styles.detectorEmpty}>No se detecta audio activo.</Text>
          ) : (
            detectedPlayback.map((app) => (
              <View key={app.packageName} style={styles.detectorRow} accessible accessibilityLabel={`${app.appName}. Audio activo. Uso ${app.usageLabel}.`}>
                <Text style={styles.detectorApp}>{app.appName}</Text>
                <Text style={styles.detectorUsage}>{app.usageLabel}</Text>
              </View>
            ))
          )}
          <Text style={styles.detectorNote}>Detectar una aplicación no permite redirigir solamente su audio. Una nota de voz puede aparecer como multimedia.</Text>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionKicker}>APLICACIONES PREFERIDAS</Text>
            <Text style={styles.sectionTitle}>Preparar pruebas</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{selectedCount}</Text>
          </View>
        </View>

        <View style={styles.appsCard}>
          {INITIAL_APPS.map((app, index) => {
            const selected = preferences.preferredApps.includes(app.id);
            return (
              <Pressable
                key={app.id}
                onPress={() => toggleApp(app.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`${app.name}. ${app.description}`}
                accessibilityHint={selected ? "Pulsa para quitarla de las aplicaciones preferidas" : "Pulsa para añadirla a las aplicaciones preferidas"}
                style={({ pressed }) => [styles.appRow, index < INITIAL_APPS.length - 1 && styles.appRowBorder, pressed && styles.rowPressed]}
              >
                <View style={[styles.appIcon, selected && styles.appIconSelected]}>
                  <Text style={[styles.appIconText, selected && styles.appIconTextSelected]}>{app.name.slice(0, 1)}</Text>
                </View>
                <View style={styles.appCopy}>
                  <Text style={styles.appName}>{app.name}</Text>
                  <Text style={styles.appDescription}>{app.description}</Text>
                </View>
                <View style={[styles.checkbox, selected && styles.checkboxSelected]} accessible={false}>
                  {selected ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={openSystemAudioSettings}
          accessibilityRole="button"
          accessibilityLabel="Abrir ajustes de Bluetooth y salida de audio"
          accessibilityHint="Abre los ajustes del sistema para elegir un dispositivo de salida"
          style={({ pressed }) => [styles.systemButton, pressed && styles.pressed]}
        >
          <View style={styles.systemIcon}>
            <Text style={styles.systemIconText}>↗</Text>
          </View>
          <View style={styles.systemCopy}>
            <Text style={styles.systemTitle}>Abrir salida de audio del sistema</Text>
            <Text style={styles.systemDescription}>Elige Bluetooth u otro dispositivo desde Android</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Pressable
          onPress={protectInBackground}
          accessibilityRole="button"
          accessibilityLabel="Proteger Sonido independiente Tipy en segundo plano"
          accessibilityHint="Solicita a Android que no aplique optimización de batería a esta aplicación"
          style={({ pressed }) => [styles.batteryButton, pressed && styles.pressed]}
        >
          <View style={styles.batteryIcon}>
            <Text style={styles.batteryIconText}>✓</Text>
          </View>
          <View style={styles.systemCopy}>
            <Text style={styles.systemTitle}>Proteger funcionamiento en segundo plano</Text>
            <Text style={styles.systemDescription}>Estado: {batteryStatus}. Pulsa para solicitar permiso.</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Pressable
          onPress={() => setIsAboutVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Información de la aplicación"
          accessibilityHint="Abre la información, bienvenida y responsables del proyecto"
          style={({ pressed }) => [styles.aboutButton, pressed && styles.pressed]}
        >
          <View style={styles.aboutIcon}>
            <Text style={styles.aboutIconText}>i</Text>
          </View>
          <View style={styles.systemCopy}>
            <Text style={styles.systemTitle}>Información de la aplicación</Text>
            <Text style={styles.systemDescription}>Bienvenida, propósito y responsables del proyecto</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        {settingsMessage ? (
          <View style={styles.messageBox} accessible accessibilityRole="alert">
            <Text style={styles.messageText}>{settingsMessage}</Text>
          </View>
        ) : null}

        <View style={styles.infoCard} accessible accessibilityLabel="Limitación de esta etapa">
          <Text style={styles.infoTitle}>Importante para HONOR X7d</Text>
          <Text style={styles.infoText}>
            Android y MagicOS pueden limitar la salida por aplicación. Esta lista prepara las pruebas; no garantiza todavía que WhatsApp use el altavoz mientras Spotify permanece en Bluetooth.
          </Text>
          {selectedNames.length > 0 ? (
            <Text style={styles.infoSelected}>Seleccionadas: {selectedNames.join(", ")}</Text>
          ) : (
            <Text style={styles.infoSelected}>No hay aplicaciones seleccionadas.</Text>
          )}
        </View>

        <Text style={styles.footer}>Sonido independiente Tipy · configuración local</Text>
      </ScrollView>

      <Modal
        visible={isAboutVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsAboutVisible(false)}
      >
        <View style={styles.aboutModal} accessible accessibilityLabel="Información de Sonido independiente Tipy">
          <ScrollView contentContainerStyle={styles.aboutContent}>
            <Text style={styles.aboutEyebrow}>SONIDO INDEPENDIENTE TIPY</Text>
            <Text style={styles.aboutTitle}>Bienvenidos a la aplicación</Text>
            <Text style={styles.aboutText}>
              Gracias por utilizar Sonido independiente Tipy. Esta aplicación fue creada para ayudar a mantener el audio multimedia por Bluetooth y dirigir la voz de comunicación, como la del lector de pantalla Jieshuo, hacia el altavoz del teléfono cuando Android lo permite.
            </Text>

            <Text style={styles.aboutHeading}>¿Qué hace la aplicación?</Text>
            <Text style={styles.aboutText}>
              Permite activar una separación experimental de audio, consultar el estado de Bluetooth y solicitar a Android que no limite la aplicación por la optimización de batería. También observa audio activo de WhatsApp y Telegram para intentar reaplicar el altavoz cuando Android lo identifica como comunicación.
            </Text>

            <Text style={styles.aboutHeading}>Responsables del proyecto</Text>
            <Text style={styles.aboutText}>
              Responsable del proyecto: Alejandro Romero.
              {'\n'}Proyecto y comunidad: Tecnología Inclusiva PY.
              {'\n'}Desarrollo y mantenimiento: equipo de Sonido independiente Tipy.
            </Text>

            <Text style={styles.aboutHeading}>Importante</Text>
            <Text style={styles.aboutText}>
              El resultado depende de Android y de MagicOS. WhatsApp o Telegram pueden aparecer como multimedia y, en ese caso, Android no permite mover solamente su audio sin afectar otras aplicaciones. La detección experimental no garantiza identificar una nota de voz concreta.
            </Text>

            <Text style={styles.aboutVersion}>Versión universal · Android 7.0 o superior · ARM32 y ARM64</Text>
            <Pressable
              onPress={() => setIsAboutVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar información de la aplicación"
              style={({ pressed }) => [styles.aboutClose, pressed && styles.pressed]}
            >
              <Text style={styles.aboutCloseText}>Cerrar</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function StatusCard({ label, value, detail, color }: { label: string; value: string; detail: string; color: string }) {
  return (
    <View style={styles.statusCard} accessible accessibilityLabel={`${label}: ${value}. ${detail}`}>
      <View style={[styles.statusAccent, { backgroundColor: color }]} />
      <Text style={styles.statusLabel}>{label}</Text>
      <Text style={styles.statusValue}>{value}</Text>
      <Text style={styles.statusDetail}>{detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 38,
    gap: 18,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 3 },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: "#102B39",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  wave: { width: 4, borderRadius: 4 },
  headerCopy: { flex: 1 },
  eyebrow: { color: "#56D6E8", fontSize: 11, fontWeight: "800", letterSpacing: 1.4, marginBottom: 4 },
  title: { color: "#F3FAFC", fontSize: 27, fontWeight: "800", letterSpacing: -0.6 },
  subtitle: { color: "#99AEB8", fontSize: 14, marginTop: 2 },
  heroCard: { backgroundColor: "#102431", borderRadius: 24, padding: 20, borderWidth: 1, borderColor: "#1C3B4B" },
  heroTopLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionKicker: { color: "#8EAAB5", fontSize: 11, fontWeight: "800", letterSpacing: 1.15 },
  livePill: { backgroundColor: "#203541", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 6 },
  livePillOn: { backgroundColor: "#164333" },
  liveDot: { width: 7, height: 7, borderRadius: 7, backgroundColor: "#F8B84E" },
  liveDotOn: { backgroundColor: "#55D98A" },
  liveText: { color: "#D5E3E8", fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  heroTitle: { color: "#F3FAFC", fontSize: 30, fontWeight: "800", marginTop: 17 },
  heroDescription: { color: "#AFC2CA", fontSize: 14, lineHeight: 21, marginTop: 4 },
  mainButton: { minHeight: 60, marginTop: 18, borderRadius: 17, backgroundColor: "#56D6E8", flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 13 },
  mainButtonOn: { backgroundColor: "#55D98A" },
  switchTrack: { width: 45, height: 27, borderRadius: 20, backgroundColor: "#D5F8FC", justifyContent: "center", padding: 3 },
  switchTrackOn: { backgroundColor: "#E7FFF0" },
  switchThumb: { width: 21, height: 21, borderRadius: 12, backgroundColor: "#12313D" },
  switchThumbOn: { alignSelf: "flex-end", backgroundColor: "#17482F" },
  mainButtonText: { color: "#08202A", fontSize: 16, fontWeight: "800" },
  hintText: { color: "#8EAAB5", fontSize: 12, lineHeight: 18, marginTop: 12 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  statusRow: { flexDirection: "row", gap: 12 },
  statusCard: { flex: 1, minHeight: 109, backgroundColor: "#0D202B", borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "#1A3642", overflow: "hidden" },
  statusAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  statusLabel: { color: "#8EAAB5", fontSize: 11, fontWeight: "700", marginBottom: 8 },
  statusValue: { color: "#F3FAFC", fontSize: 18, fontWeight: "800" },
  statusDetail: { color: "#78909B", fontSize: 11, lineHeight: 16, marginTop: 4 },
  detectorCard: { backgroundColor: "#102C39", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#2C5665" },
  detectorTitle: { color: "#56D6E8", fontSize: 11, fontWeight: "800", letterSpacing: 1.15 },
  detectorDescription: { color: "#B8CBD1", fontSize: 13, lineHeight: 19, marginTop: 6 },
  detectorEmpty: { color: "#F3FAFC", fontSize: 14, fontWeight: "700", marginTop: 12 },
  detectorRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#2C5665" },
  detectorApp: { color: "#F3FAFC", fontSize: 15, fontWeight: "800" },
  detectorUsage: { color: "#7FDCEA", fontSize: 13, fontWeight: "700" },
  detectorNote: { color: "#8EAAB5", fontSize: 11, lineHeight: 16, marginTop: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  sectionTitle: { color: "#F3FAFC", fontSize: 21, fontWeight: "800", marginTop: 5 },
  countBadge: { backgroundColor: "#153747", minWidth: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  countText: { color: "#56D6E8", fontSize: 15, fontWeight: "800" },
  appsCard: { backgroundColor: "#0D202B", borderRadius: 20, borderWidth: 1, borderColor: "#1A3642", overflow: "hidden" },
  appRow: { minHeight: 70, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 12 },
  appRowBorder: { borderBottomWidth: 1, borderBottomColor: "#1A3642" },
  rowPressed: { backgroundColor: "#15303D" },
  appIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#173542", alignItems: "center", justifyContent: "center" },
  appIconSelected: { backgroundColor: "#1D5361" },
  appIconText: { color: "#9EB8C2", fontSize: 16, fontWeight: "800" },
  appIconTextSelected: { color: "#D5F8FC" },
  appCopy: { flex: 1 },
  appName: { color: "#F3FAFC", fontSize: 15, fontWeight: "700" },
  appDescription: { color: "#78909B", fontSize: 12, marginTop: 3 },
  checkbox: { width: 26, height: 26, borderRadius: 9, borderWidth: 1.5, borderColor: "#46616C", alignItems: "center", justifyContent: "center" },
  checkboxSelected: { borderColor: "#56D6E8", backgroundColor: "#56D6E8" },
  checkmark: { color: "#08202A", fontSize: 17, fontWeight: "900", lineHeight: 20 },
  systemButton: { minHeight: 70, borderRadius: 19, borderWidth: 1, borderColor: "#2C5665", backgroundColor: "#102C39", flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  batteryButton: { minHeight: 70, borderRadius: 19, borderWidth: 1, borderColor: "#456044", backgroundColor: "#172D29", flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  systemIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#194655", alignItems: "center", justifyContent: "center" },
  systemIconText: { color: "#56D6E8", fontSize: 23, fontWeight: "700" },
  batteryIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#28503E", alignItems: "center", justifyContent: "center" },
  batteryIconText: { color: "#9AF0B1", fontSize: 21, fontWeight: "900" },
  aboutButton: { minHeight: 70, borderRadius: 19, borderWidth: 1, borderColor: "#3A4D70", backgroundColor: "#17243A", flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  aboutIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#2B4771", alignItems: "center", justifyContent: "center" },
  aboutIconText: { color: "#B9D4FF", fontSize: 23, fontWeight: "900" },
  aboutModal: { flex: 1, backgroundColor: "#08141D" },
  aboutContent: { padding: 24, paddingTop: 32, paddingBottom: 40, gap: 12 },
  aboutEyebrow: { color: "#56D6E8", fontSize: 12, fontWeight: "800", letterSpacing: 1.2 },
  aboutTitle: { color: "#F3FAFC", fontSize: 28, fontWeight: "800", lineHeight: 35, marginBottom: 4 },
  aboutHeading: { color: "#7FDCEA", fontSize: 17, fontWeight: "800", marginTop: 14 },
  aboutText: { color: "#C0D0D6", fontSize: 15, lineHeight: 23 },
  aboutVersion: { color: "#8EAAB5", fontSize: 12, lineHeight: 18, marginTop: 12 },
  aboutClose: { minHeight: 54, borderRadius: 16, backgroundColor: "#56D6E8", alignItems: "center", justifyContent: "center", marginTop: 10 },
  aboutCloseText: { color: "#08202A", fontSize: 16, fontWeight: "800" },
  systemCopy: { flex: 1 },
  systemTitle: { color: "#F3FAFC", fontSize: 14, fontWeight: "800" },
  systemDescription: { color: "#8EAAB5", fontSize: 12, marginTop: 3 },
  chevron: { color: "#56D6E8", fontSize: 28, fontWeight: "300" },
  messageBox: { backgroundColor: "#4B3315", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#805C22" },
  messageText: { color: "#FFE1A6", fontSize: 13, lineHeight: 19 },
  infoCard: { backgroundColor: "#13232B", borderRadius: 18, padding: 16, borderLeftWidth: 4, borderLeftColor: "#F8B84E" },
  infoTitle: { color: "#FFE1A6", fontSize: 14, fontWeight: "800" },
  infoText: { color: "#B8C7CC", fontSize: 13, lineHeight: 20, marginTop: 6 },
  infoSelected: { color: "#7FDCEA", fontSize: 12, lineHeight: 18, marginTop: 10 },
  footer: { color: "#607A85", textAlign: "center", fontSize: 11, marginTop: 4 },
});
