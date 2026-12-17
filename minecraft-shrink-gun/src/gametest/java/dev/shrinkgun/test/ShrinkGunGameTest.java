package dev.shrinkgun.test;

import dev.shrinkgun.ShrinkGunItem;
import dev.shrinkgun.ShrinkGunMod;
import dev.shrinkgun.ShrinkMode;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.commands.arguments.EntityAnchorArgument;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.animal.pig.Pig;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.GameType;
import net.minecraft.world.phys.Vec3;

/** Automated in-game test: shoots a pig with every magazine and checks its size. */
public class ShrinkGunGameTest {
    private static void shoot(GameTestHelper helper, Player player, Pig pig) {
        player.lookAt(EntityAnchorArgument.Anchor.EYES, pig.getBoundingBox().getCenter());
        player.getItemInHand(InteractionHand.MAIN_HAND).getItem().use(helper.getLevel(), player, InteractionHand.MAIN_HAND);
    }

    private static void expectScale(GameTestHelper helper, Pig pig, double expected, String step) {
        double actual = pig.getAttributeBaseValue(Attributes.SCALE);
        helper.assertTrue(Math.abs(actual - expected) < 1e-6, step + ": expected scale " + expected + " but was " + actual);
    }

    @GameTest
    public void shrinkAndRestore(GameTestHelper helper) {
        Pig pig = helper.spawn(EntityTypes.PIG, new Vec3(1.5, 1, 6.5));
        pig.setNoAi(true);

        Player player = helper.makeMockPlayer(GameType.SURVIVAL);
        player.snapTo(helper.absoluteVec(new Vec3(1.5, 1, 1.5)));
        ItemStack gun = new ItemStack(ShrinkGunMod.SHRINK_GUN);
        player.setItemInHand(InteractionHand.MAIN_HAND, gun);

        helper.assertTrue(ShrinkGunItem.getMode(gun) == ShrinkMode.SHRINK_2, "new gun should start on x2");

        shoot(helper, player, pig);
        expectScale(helper, pig, 0.5, "first x2 shot");

        shoot(helper, player, pig);
        expectScale(helper, pig, 0.25, "second x2 shot");

        ShrinkGunItem.setMode(gun, ShrinkMode.SHRINK_2.next()); // reload -> x3
        helper.assertTrue(ShrinkGunItem.getMode(gun) == ShrinkMode.SHRINK_3, "reload after x2 should give x3");
        ShrinkGunItem.setMode(gun, ShrinkMode.RESTORE);
        shoot(helper, player, pig);
        expectScale(helper, pig, 1.0, "restore shot");

        ShrinkGunItem.setMode(gun, ShrinkMode.SHRINK_3);
        shoot(helper, player, pig);
        expectScale(helper, pig, 1.0 / 3.0, "x3 shot");

        ShrinkGunItem.setMode(gun, ShrinkMode.RESTORE);
        shoot(helper, player, pig);
        ShrinkGunItem.setMode(gun, ShrinkMode.SHRINK_4);
        shoot(helper, player, pig);
        expectScale(helper, pig, 0.25, "x4 shot");

        shoot(helper, player, pig);
        shoot(helper, player, pig);
        expectScale(helper, pig, ShrinkGunItem.MIN_SCALE, "never smaller than the minimum");

        helper.assertTrue(ShrinkMode.RESTORE.next() == ShrinkMode.SHRINK_2, "reload after restore should loop back to x2");
        helper.succeed();
    }

    @GameTest
    public void missDoesNothing(GameTestHelper helper) {
        Pig pig = helper.spawn(EntityTypes.PIG, new Vec3(1.5, 1, 6.5));
        pig.setNoAi(true);
        Player player = helper.makeMockPlayer(GameType.SURVIVAL);
        player.snapTo(helper.absoluteVec(new Vec3(1.5, 1, 1.5)));
        player.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(ShrinkGunMod.SHRINK_GUN));
        player.lookAt(EntityAnchorArgument.Anchor.EYES, player.getEyePosition().add(-5, 3, -5)); // look away
        player.getMainHandItem().getItem().use(helper.getLevel(), player, InteractionHand.MAIN_HAND);
        expectScale(helper, pig, 1.0, "missed shot");
        helper.succeed();
    }

    @GameTest
    public void hitboxShrinksToo(GameTestHelper helper) {
        Pig pig = helper.spawn(EntityTypes.PIG, new Vec3(1.5, 1, 6.5));
        pig.setNoAi(true);
        double heightBefore = pig.getBoundingBox().getYsize();
        double widthBefore = pig.getBoundingBox().getXsize();

        Player player = helper.makeMockPlayer(GameType.SURVIVAL);
        player.snapTo(helper.absoluteVec(new Vec3(1.5, 1, 1.5)));
        player.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(ShrinkGunMod.SHRINK_GUN));
        shoot(helper, player, pig);

        helper.assertTrue(Math.abs(pig.getBoundingBox().getYsize() - heightBefore / 2) < 1e-3,
                "hitbox height should halve: " + heightBefore + " -> " + pig.getBoundingBox().getYsize());
        helper.assertTrue(Math.abs(pig.getBoundingBox().getXsize() - widthBefore / 2) < 1e-3,
                "hitbox width should halve: " + widthBefore + " -> " + pig.getBoundingBox().getXsize());
        helper.succeed();
    }

    @GameTest
    public void shootYourself(GameTestHelper helper) {
        Player player = helper.makeMockPlayer(GameType.SURVIVAL);
        player.snapTo(helper.absoluteVec(new Vec3(1.5, 1, 1.5)));
        ItemStack gun = new ItemStack(ShrinkGunMod.SHRINK_GUN);
        player.setItemInHand(InteractionHand.MAIN_HAND, gun);
        double heightBefore = player.getBoundingBox().getYsize();

        ShrinkGunItem.shootSelf(player);
        helper.assertTrue(Math.abs(player.getAttributeBaseValue(Attributes.SCALE) - 0.5) < 1e-6, "self shot x2");
        helper.assertTrue(Math.abs(player.getBoundingBox().getYsize() - heightBefore / 2) < 1e-3, "own hitbox halves");

        ShrinkGunItem.shootSelf(player); // still on cooldown: nothing happens
        helper.assertTrue(Math.abs(player.getAttributeBaseValue(Attributes.SCALE) - 0.5) < 1e-6, "cooldown blocks rapid fire");

        player.getCooldowns().removeCooldown(player.getCooldowns().getCooldownGroup(gun));
        ShrinkGunItem.setMode(gun, ShrinkMode.RESTORE);
        ShrinkGunItem.shootSelf(player);
        helper.assertTrue(Math.abs(player.getAttributeBaseValue(Attributes.SCALE) - 1.0) < 1e-6, "self restore");
        helper.succeed();
    }
}
