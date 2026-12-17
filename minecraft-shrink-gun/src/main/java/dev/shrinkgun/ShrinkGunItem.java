package dev.shrinkgun;

import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeInstance;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import java.util.Optional;

public class ShrinkGunItem extends Item {
    /** How far the shrink ray reaches, in blocks. */
    public static final double RANGE = 48.0;
    /** Smallest allowed size (the game itself does not allow less than 1/16). */
    public static final double MIN_SCALE = 0.0625;
    /** Cooldown between shots, in ticks (20 ticks = 1 second). */
    public static final int COOLDOWN_TICKS = 8;

    private static final int RAY_COLOR = 0x39FF7A;

    public ShrinkGunItem(Properties properties) {
        super(properties);
    }

    public static ShrinkMode getMode(ItemStack stack) {
        return ShrinkMode.byIndex(stack.getOrDefault(ShrinkGunMod.MODE, 0));
    }

    public static void setMode(ItemStack stack, ShrinkMode mode) {
        stack.set(ShrinkGunMod.MODE, mode.ordinal());
    }

    @Override
    public Component getName(ItemStack stack) {
        return Component.translatable(this.getDescriptionId())
                .append(" [")
                .append(Component.translatable(getMode(stack).translationKey()))
                .append("]");
    }

    @Override
    public InteractionResult use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (!(level instanceof ServerLevel serverLevel)) {
            return InteractionResult.SUCCESS;
        }

        ShrinkMode mode = getMode(stack);
        Vec3 start = player.getEyePosition();
        Vec3 look = player.getViewVector(1.0F);
        Vec3 end = start.add(look.scale(RANGE));

        // Stop the ray at the first solid block.
        BlockHitResult blockHit = level.clip(new ClipContext(start, end,
                ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, player));
        if (blockHit.getType() != HitResult.Type.MISS) {
            end = blockHit.getLocation();
        }

        LivingEntity target = findTarget(level, player, start, end);
        Vec3 rayEnd = target != null ? target.getBoundingBox().getCenter() : end;

        drawRay(serverLevel, start.add(look.scale(0.6)).add(0, -0.15, 0), rayEnd);
        level.playSound(null, player.getX(), player.getY(), player.getZ(),
                SoundEvents.ILLUSIONER_CAST_SPELL, SoundSource.PLAYERS, 0.7F, 1.8F);

        if (target != null) {
            applyShrink(serverLevel, target, mode);
        }

        player.getCooldowns().addCooldown(stack, COOLDOWN_TICKS);
        return InteractionResult.SUCCESS;
    }

    private static LivingEntity findTarget(Level level, Player shooter, Vec3 start, Vec3 end) {
        AABB searchBox = new AABB(start, end).inflate(1.0);
        LivingEntity best = null;
        double bestDistance = Double.MAX_VALUE;
        for (Entity entity : level.getEntities(shooter, searchBox,
                e -> e instanceof LivingEntity && e.isAlive() && !e.isSpectator())) {
            AABB box = entity.getBoundingBox().inflate(0.3);
            Optional<Vec3> hit = box.clip(start, end);
            if (box.contains(start)) {
                hit = Optional.of(start);
            }
            if (hit.isPresent()) {
                double distance = start.distanceToSqr(hit.get());
                if (distance < bestDistance) {
                    bestDistance = distance;
                    best = (LivingEntity) entity;
                }
            }
        }
        return best;
    }

    /** Shoot yourself with the gun in your hand (the "," key). */
    public static void shootSelf(Player player) {
        if (!(player.level() instanceof ServerLevel level)) {
            return;
        }
        for (InteractionHand hand : InteractionHand.values()) {
            ItemStack stack = player.getItemInHand(hand);
            if (stack.getItem() instanceof ShrinkGunItem) {
                if (player.getCooldowns().isOnCooldown(stack)) {
                    return;
                }
                level.playSound(null, player.getX(), player.getY(), player.getZ(),
                        SoundEvents.ILLUSIONER_CAST_SPELL, SoundSource.PLAYERS, 0.7F, 1.8F);
                applyShrink(level, player, getMode(stack));
                player.getCooldowns().addCooldown(stack, COOLDOWN_TICKS);
                return;
            }
        }
    }

    public static void applyShrink(ServerLevel level, LivingEntity target, ShrinkMode mode) {
        AttributeInstance scale = target.getAttribute(Attributes.SCALE);
        if (scale == null) {
            return;
        }

        double newScale;
        if (mode == ShrinkMode.RESTORE) {
            newScale = 1.0;
        } else {
            // Shrink relative to the current size: every shot makes it 2/3/4 times smaller.
            newScale = Math.max(MIN_SCALE, scale.getBaseValue() / mode.factor);
        }
        scale.setBaseValue(newScale);
        // Resize the hitbox right away (the game would otherwise only do it on the next tick).
        target.refreshDimensions();

        Vec3 c = target.getBoundingBox().getCenter();
        if (mode == ShrinkMode.RESTORE) {
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, c.x, c.y, c.z, 25, 0.5, 0.6, 0.5, 0.05);
            level.playSound(null, c.x, c.y, c.z, SoundEvents.PLAYER_LEVELUP,
                    SoundSource.PLAYERS, 0.6F, 1.4F);
        } else {
            level.sendParticles(ParticleTypes.REVERSE_PORTAL, c.x, c.y, c.z, 40, 0.4, 0.5, 0.4, 0.15);
            level.playSound(null, c.x, c.y, c.z, SoundEvents.CHICKEN_EGG,
                    SoundSource.PLAYERS, 1.0F, 2.0F);
        }
    }

    private static void drawRay(ServerLevel level, Vec3 from, Vec3 to) {
        DustParticleOptions dust = new DustParticleOptions(RAY_COLOR, 0.8F);
        double length = from.distanceTo(to);
        int steps = (int) Math.min(200, Math.max(2, length * 3));
        for (int i = 0; i <= steps; i++) {
            Vec3 p = from.lerp(to, i / (double) steps);
            level.sendParticles(dust, p.x, p.y, p.z, 1, 0, 0, 0, 0);
        }
    }
}
