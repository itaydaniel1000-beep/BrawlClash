package dev.shrinkgun;

import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Sent from the client to the server when the player presses the shoot-yourself key. */
public record ShootSelfPayload() implements CustomPacketPayload {
    public static final ShootSelfPayload INSTANCE = new ShootSelfPayload();
    public static final Type<ShootSelfPayload> TYPE = new Type<>(ShrinkGunMod.id("shoot_self"));
    public static final StreamCodec<ByteBuf, ShootSelfPayload> CODEC = StreamCodec.unit(INSTANCE);

    @Override
    public Type<? extends CustomPacketPayload> type() {
        return TYPE;
    }
}
