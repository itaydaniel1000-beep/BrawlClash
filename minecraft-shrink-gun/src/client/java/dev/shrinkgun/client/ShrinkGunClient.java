package dev.shrinkgun.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.shrinkgun.ReloadPayload;
import dev.shrinkgun.ShrinkGunItem;
import dev.shrinkgun.ShrinkGunMod;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import org.lwjgl.glfw.GLFW;

public class ShrinkGunClient implements ClientModInitializer {
    private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(ShrinkGunMod.id("main"));

    public static final KeyMapping RELOAD = KeyMappingHelper.registerKeyMapping(new KeyMapping(
            "key.shrinkgun.reload", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_R, CATEGORY));

    @Override
    public void onInitializeClient() {
        ClientTickEvents.END_CLIENT_TICK.register(ShrinkGunClient::onTick);
    }

    private static void onTick(Minecraft client) {
        while (RELOAD.consumeClick()) {
            if (client.player == null) {
                continue;
            }
            boolean holdingGun = client.player.getMainHandItem().getItem() instanceof ShrinkGunItem
                    || client.player.getOffhandItem().getItem() instanceof ShrinkGunItem;
            if (holdingGun) {
                ClientPlayNetworking.send(ReloadPayload.INSTANCE);
            }
        }
    }
}
