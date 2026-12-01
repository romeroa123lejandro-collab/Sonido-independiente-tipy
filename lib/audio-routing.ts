import { Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";

type NativeAudioRouting = {
  enableSpeakerRouting(): Promise<AudioRoutingResult>;
  ensureSpeakerRouting(): Promise<AudioRoutingResult>;
  disableSpeakerRouting(): Promise<AudioRoutingResult>;
  getStatus(): Promise<AudioRoutingStatus>;
  getActivePlaybackApps(): Promise<ActivePlaybackApp[]>;
};

export type AudioRoutingResult = {
  ok: boolean;
  message: string;
  apiLevel: number;
  currentDevice: string | null;
};

export type AudioRoutingStatus = {
  supported: boolean;
  apiLevel: number;
  bluetoothConnected: boolean;
  currentDevice: string | null;
  availableDevices: string[];
  message: string;
};

export type ActivePlaybackApp = {
  packageName: string;
  appName: string;
  usage: number;
  usageLabel: string;
};

let nativeModule: NativeAudioRouting | null = null;

function getNativeModule(): NativeAudioRouting | null {
  if (Platform.OS !== "android") return null;
  if (nativeModule) return nativeModule;
  try {
    nativeModule = requireNativeModule<NativeAudioRouting>("SonidoAudioRouting");
    return nativeModule;
  } catch {
    return null;
  }
}

export async function enableSpeakerRouting(): Promise<AudioRoutingResult> {
  const module = getNativeModule();
  if (!module) {
    return {
      ok: false,
      message: "El módulo nativo de audio no está disponible en esta plataforma.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
  try {
    return await module.enableSpeakerRouting();
  } catch {
    return {
      ok: false,
      message: "Android no permitió cambiar la salida de comunicación.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
}

export async function ensureSpeakerRouting(): Promise<AudioRoutingResult> {
  const module = getNativeModule();
  if (!module) {
    return {
      ok: false,
      message: "El módulo nativo de audio no está disponible en esta plataforma.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
  try {
    return await module.ensureSpeakerRouting();
  } catch {
    return {
      ok: false,
      message: "Android no pudo volver a fijar el altavoz de comunicación.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
}

export async function disableSpeakerRouting(): Promise<AudioRoutingResult> {
  const module = getNativeModule();
  if (!module) {
    return {
      ok: false,
      message: "El módulo nativo de audio no está disponible en esta plataforma.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
  try {
    return await module.disableSpeakerRouting();
  } catch {
    return {
      ok: false,
      message: "Android no permitió restablecer la salida de comunicación.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
}

export async function getAudioRoutingStatus(): Promise<AudioRoutingStatus | null> {
  const module = getNativeModule();
  if (!module) return null;
  try {
    return await module.getStatus();
  } catch {
    return null;
  }
}

export async function getActivePlaybackApps(): Promise<ActivePlaybackApp[]> {
  const module = getNativeModule();
  if (!module) return [];
  try {
    return await module.getActivePlaybackApps();
  } catch {
    return [];
  }
}
