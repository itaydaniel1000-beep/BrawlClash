package dev.shrinkgun;

import com.mojang.serialization.Codec;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.creativetab.v1.CreativeModeTabEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

public class ShrinkGunMod implements ModInitializer {
    public static final String MOD_ID = "shrinkgun";

    public static Identifier id(String path) {
        return Identifier.fromNamespaceAndPath(MOD_ID, path);
    }

    /** Which magazine (mode) is loaded in the gun, saved on the item itself. */
    public static final DataComponentType<Integer> MODE = Registry.register(
            BuiltInRegistries.DATA_COMPONENT_TYPE, id("mode"),
            DataComponentType.<Integer>builder()
                    .persistent(Codec.INT)
                    .networkSynchronized(ByteBufCodecs.VAR_INT)
                    .build());

    public static final ResourceKey<Item> SHRINK_GUN_KEY = ResourceKey.create(Registries.ITEM, id("shrink_gun"));

    public static final Item SHRINK_GUN = Registry.register(BuiltInRegistries.ITEM, SHRINK_GUN_KEY,
            new ShrinkGunItem(new Item.Properties()
                    .setId(SHRINK_GUN_KEY)
                    .stacksTo(1)
                    .component(MODE, 0)));

    @Override
    public void onInitialize() {
        CreativeModeTabEvents.modifyOutputEvent(CreativeModeTabs.COMBAT).register(output -> output.accept(SHRINK_GUN));

        PayloadTypeRegistry.serverboundPlay().register(ReloadPayload.TYPE, ReloadPayload.CODEC);
        ServerPlayNetworking.registerGlobalReceiver(ReloadPayload.TYPE,
                (payload, context) -> reload(context.player()));

        PayloadTypeRegistry.serverboundPlay().register(ShootSelfPayload.TYPE, ShootSelfPayload.CODEC);
        ServerPlayNetworking.registerGlobalReceiver(ShootSelfPayload.TYPE,
                (payload, context) -> ShrinkGunItem.shootSelf(context.player()));
    }

    /** Switch the gun in the player's hand to the next magazine. */
    private static void reload(ServerPlayer player) {
        for (InteractionHand hand : InteractionHand.values()) {
            ItemStack stack = player.getItemInHand(hand);
            if (stack.getItem() instanceof ShrinkGunItem) {
                ShrinkMode next = ShrinkGunItem.getMode(stack).next();
                ShrinkGunItem.setMode(stack, next);
                player.level().playSound(null, player.getX(), player.getY(), player.getZ(),
                        SoundEvents.CROSSBOW_LOADING_END.value(), SoundSource.PLAYERS, 1.0F, 1.3F);
                player.sendOverlayMessage(Component.translatable("message.shrinkgun.reload",
                        Component.translatable(next.translationKey())));
                return;
            }
        }
    }
}
