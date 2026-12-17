package dev.shrinkgun;

/**
 * The gun's "magazines". Pressing the reload key (R by default) cycles through them.
 */
public enum ShrinkMode {
    SHRINK_2(2.0),
    SHRINK_3(3.0),
    SHRINK_4(4.0),
    RESTORE(1.0);

    /** How many times smaller a hit target becomes (RESTORE resets to normal size instead). */
    public final double factor;

    ShrinkMode(double factor) {
        this.factor = factor;
    }

    public String translationKey() {
        return "mode.shrinkgun." + name().toLowerCase();
    }

    public ShrinkMode next() {
        ShrinkMode[] all = values();
        return all[(ordinal() + 1) % all.length];
    }

    public static ShrinkMode byIndex(int index) {
        ShrinkMode[] all = values();
        return all[Math.floorMod(index, all.length)];
    }
}
