package com.tipy.audio

import android.content.Context
import android.content.Intent
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SonidoAudioRoutingModule : Module() {
  private val routingHandler = Handler(Looper.getMainLooper())
  private var enforcementRunning = false
  private val enforcementRunnable = object : Runnable {
    override fun run() {
      if (!enforcementRunning) return
      applySpeakerRouting()
      routingHandler.postDelayed(this, 3000L)
    }
  }

  private val audioManager: AudioManager
    get() = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  override fun definition() = ModuleDefinition {
    Name("SonidoAudioRouting")

    AsyncFunction("enableSpeakerRouting") {
      enableSpeakerRouting()
    }

    AsyncFunction("ensureSpeakerRouting") {
      ensureSpeakerRouting()
    }

    AsyncFunction("disableSpeakerRouting") {
      disableSpeakerRouting()
    }

    AsyncFunction("getStatus") {
      getStatus()
    }

    AsyncFunction("getActivePlaybackApps") {
      getActivePlaybackApps()
    }

    AsyncFunction("getBatteryOptimizationStatus") {
      getBatteryOptimizationStatus()
    }

    AsyncFunction("requestBatteryOptimizationExemption") {
      requestBatteryOptimizationExemption()
    }
  }

  private fun enableSpeakerRouting(): Map<String, Any?> {
    val response = applySpeakerRouting()
    startEnforcement()
    return response
  }

  private fun ensureSpeakerRouting(): Map<String, Any?> {
    val response = applySpeakerRouting()
    startEnforcement()
    return response
  }

  private fun startEnforcement() {
    if (enforcementRunning) return
    enforcementRunning = true
    routingHandler.removeCallbacks(enforcementRunnable)
    routingHandler.post(enforcementRunnable)
  }

  private fun stopEnforcement() {
    enforcementRunning = false
    routingHandler.removeCallbacks(enforcementRunnable)
  }

  private fun applySpeakerRouting(): Map<String, Any?> {
    val apiLevel = Build.VERSION.SDK_INT
    if (apiLevel >= Build.VERSION_CODES.S) {
      val speaker = audioManager.availableCommunicationDevices.firstOrNull {
        it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
      }
      if (speaker == null) {
        return result(false, "No encontré el altavoz del teléfono entre las salidas de comunicación.", apiLevel)
      }
      val accepted = audioManager.setCommunicationDevice(speaker)
      val current = audioManager.communicationDevice
      val confirmed = current?.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
      return result(
        accepted,
        if (accepted && confirmed) {
          "Voz de comunicación enviada al altavoz del teléfono. El multimedia conserva su ruta del sistema."
        } else if (accepted) {
          "Android aceptó el altavoz; se seguirá comprobando hasta confirmarlo."
        } else {
          "Android rechazó el cambio de salida de comunicación."
        },
        apiLevel,
        current
      )
    }

    @Suppress("DEPRECATION")
    audioManager.isSpeakerphoneOn = true
    @Suppress("DEPRECATION")
    val confirmed = audioManager.isSpeakerphoneOn
    return result(
      confirmed,
      if (confirmed) {
        "Altavoz de comunicación activado mediante compatibilidad Android antigua."
      } else {
        "Android no confirmó la activación del altavoz."
      },
      apiLevel
    )
  }

  private fun disableSpeakerRouting(): Map<String, Any?> {
    stopEnforcement()
    val apiLevel = Build.VERSION.SDK_INT
    if (apiLevel >= Build.VERSION_CODES.S) {
      audioManager.clearCommunicationDevice()
      val current = audioManager.communicationDevice
      return result(
        true,
        "Se limpió la ruta fija de comunicación y Android vuelve a elegir la salida normal.",
        apiLevel,
        current
      )
    }

    @Suppress("DEPRECATION")
    audioManager.isSpeakerphoneOn = false
    @Suppress("DEPRECATION")
    val confirmed = !audioManager.isSpeakerphoneOn
    return result(
      confirmed,
      if (confirmed) "Se restableció la salida de comunicación." else "Android no confirmó el restablecimiento.",
      apiLevel
    )
  }

  private fun getStatus(): Map<String, Any?> {
    val apiLevel = Build.VERSION.SDK_INT
    if (apiLevel < Build.VERSION_CODES.S) {
      @Suppress("DEPRECATION")
      val speakerOn = audioManager.isSpeakerphoneOn
      return mapOf(
        "supported" to true,
        "apiLevel" to apiLevel,
        "bluetoothConnected" to hasBluetoothOutput(audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)),
        "currentDevice" to if (speakerOn) "Altavoz del teléfono" else null,
        "availableDevices" to emptyList<String>(),
        "message" to "Android antiguo: se usa el modo de compatibilidad del altavoz."
      )
    }

    val available = audioManager.availableCommunicationDevices
    val current = audioManager.communicationDevice
    return mapOf(
      "supported" to true,
      "apiLevel" to apiLevel,
      "bluetoothConnected" to hasBluetoothOutput(audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)),
      "currentDevice" to current?.let { deviceLabel(it) },
      "availableDevices" to available.map { deviceLabel(it) },
      "message" to "Android permite seleccionar una salida para audio de comunicación."
    )
  }

  private fun getBatteryOptimizationStatus(): Map<String, Any?> {
    val apiLevel = Build.VERSION.SDK_INT
    if (apiLevel < Build.VERSION_CODES.M) {
      return mapOf(
        "supported" to false,
        "ignored" to true,
        "message" to "Esta versión de Android no aplica optimización de batería por aplicación."
      )
    }
    val powerManager = appContext.reactContext?.getSystemService(Context.POWER_SERVICE) as PowerManager
    val ignored = powerManager.isIgnoringBatteryOptimizations(appContext.reactContext!!.packageName)
    return mapOf(
      "supported" to true,
      "ignored" to ignored,
      "message" to if (ignored) {
        "Android no está optimizando la batería de Sonido independiente Tipy."
      } else {
        "Android todavía puede limitar la aplicación en segundo plano."
      }
    )
  }

  private fun requestBatteryOptimizationExemption(): Map<String, Any?> {
    val context = appContext.reactContext ?: return mapOf(
      "ok" to false,
      "ignored" to false,
      "message" to "No se pudo abrir el ajuste de batería."
    )
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
      return mapOf(
        "ok" to true,
        "ignored" to true,
        "message" to "Esta versión de Android no necesita excluir la aplicación."
      )
    }
    val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    val packageName = context.packageName
    if (powerManager.isIgnoringBatteryOptimizations(packageName)) {
      return mapOf(
        "ok" to true,
        "ignored" to true,
        "message" to "La aplicación ya está excluida de la optimización de batería."
      )
    }
    return try {
      val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
        data = Uri.parse("package:$packageName")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      mapOf(
        "ok" to true,
        "ignored" to false,
        "message" to "Se abrió el permiso. Confirma Permitir para que Android no limite la aplicación."
      )
    } catch (_: Exception) {
      mapOf(
        "ok" to false,
        "ignored" to false,
        "message" to "Android no permitió abrir la solicitud. Puedes excluir la aplicación desde Ajustes, Batería."
      )
    }
  }

  private fun getActivePlaybackApps(): List<Map<String, Any?>> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return emptyList()

    val targets = setOf("com.whatsapp", "org.telegram.messenger", "org.thunderdog.challegram")
    val packageManager = appContext.reactContext?.packageManager ?: return emptyList()
    val result = linkedMapOf<String, Map<String, Any?>>()

    audioManager.activePlaybackConfigurations.forEach { configuration ->
      val playerState = runCatching {
        configuration.javaClass.getMethod("getPlayerState").invoke(configuration) as Int
      }.getOrNull()
      if (playerState != null && playerState != 2) return@forEach
      val clientUid = runCatching {
        configuration.javaClass.getMethod("getClientUid").invoke(configuration) as Int
      }.getOrNull() ?: return@forEach
      val packageNames = packageManager.getPackagesForUid(clientUid).orEmpty()
      val matchedPackage = packageNames.firstOrNull { it in targets } ?: return@forEach
      val usage = configuration.audioAttributes.usage
      val appName = try {
        packageManager.getApplicationLabel(packageManager.getApplicationInfo(matchedPackage, 0)).toString()
      } catch (_: Exception) {
        if (matchedPackage == "com.whatsapp") "WhatsApp" else "Telegram"
      }
      result[matchedPackage] = mapOf(
        "packageName" to matchedPackage,
        "appName" to appName,
        "usage" to usage,
        "usageLabel" to usageLabel(usage)
      )
    }
    return result.values.toList()
  }

  private fun usageLabel(usage: Int): String {
    return when (usage) {
      android.media.AudioAttributes.USAGE_VOICE_COMMUNICATION -> "comunicación"
      android.media.AudioAttributes.USAGE_NOTIFICATION -> "notificación"
      android.media.AudioAttributes.USAGE_MEDIA -> "multimedia"
      android.media.AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY -> "accesibilidad"
      else -> "otro tipo de audio"
    }
  }

  private fun result(
    ok: Boolean,
    message: String,
    apiLevel: Int,
    current: AudioDeviceInfo? = if (apiLevel >= Build.VERSION_CODES.S) audioManager.communicationDevice else null
  ): Map<String, Any?> {
    return mapOf(
      "ok" to ok,
      "message" to message,
      "apiLevel" to apiLevel,
      "currentDevice" to current?.let { deviceLabel(it) }
    )
  }

  private fun hasBluetoothOutput(devices: Array<AudioDeviceInfo>): Boolean {
    return devices.any {
      it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
        it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
        it.type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
        it.type == AudioDeviceInfo.TYPE_BLE_SPEAKER
    }
  }

  private fun deviceLabel(device: AudioDeviceInfo): String {
    val name = device.productName?.toString()?.trim().orEmpty()
    val type = when (device.type) {
      AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "Altavoz del teléfono"
      AudioDeviceInfo.TYPE_BUILTIN_EARPIECE -> "Auricular del teléfono"
      AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "Bluetooth multimedia"
      AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> "Bluetooth comunicación"
      AudioDeviceInfo.TYPE_BLE_HEADSET -> "Auricular Bluetooth LE"
      AudioDeviceInfo.TYPE_BLE_SPEAKER -> "Altavoz Bluetooth LE"
      else -> "Dispositivo de audio"
    }
    return if (name.isNotEmpty() && name != type) "$type: $name" else type
  }
}
