package com.service.order;

import java.util.ArrayList;
import java.util.List;

/** Single policy for locked writes and both read models. Legacy labels stay at the storage boundary. */
public record OrderRules(Phase phase, boolean pickup, String paymentMode, String paymentStatus,
                         boolean hasAttempt) {
    public enum Phase {
        PENDING("未支付"), ACCEPTED("已接单"), PREPARING("制作中"), DISPATCHED("配送中"),
        COMPLETED("已完成"), CANCELLED("已取消"), UNKNOWN("");
        public final String stored;
        Phase(String stored) { this.stored = stored; }
        static Phase from(Object value) {
            for (Phase phase : values()) if (phase.stored.equals(value)) return phase;
            return UNKNOWN;
        }
    }

    public static OrderRules of(Object state, Object mode, Object paymentMode, Object paid, boolean attempt) {
        boolean valid = "pickup".equals(mode) || "delivery".equals(mode);
        return new OrderRules(valid ? Phase.from(state) : Phase.UNKNOWN, "pickup".equals(mode),
                String.valueOf(paymentMode), String.valueOf(paid), attempt);
    }

    public boolean canCancel(boolean staff) {
        if (!modern() || !(phase == Phase.PENDING || (staff &&
                (phase == Phase.ACCEPTED || phase == Phase.PREPARING)))) return false;
        return "refunded".equals(paymentStatus) || ("unpaid".equals(paymentStatus) && !hasAttempt);
    }

    private boolean modern() {
        return "offline".equals(paymentMode) || "prepaid".equals(paymentMode);
    }

    private String progress() {
        if (!modern() || !("paid".equals(paymentStatus) ||
                ("offline".equals(paymentMode) && "unpaid".equals(paymentStatus)))) return "";
        return switch (phase) {
            case PENDING -> "accept";
            case ACCEPTED -> "prepare";
            case PREPARING -> pickup ? "complete" : "dispatch";
            case DISPATCHED -> pickup ? "" : "complete";
            default -> "";
        };
    }

    public List<String> actions(boolean staff) {
        List<String> allowed = new ArrayList<>(2);
        String action = progress();
        if (staff && !action.isEmpty()) allowed.add(action);
        if (canCancel(staff)) allowed.add("cancel");
        return allowed;
    }

    public Phase next(String action, boolean staff) {
        if (action == null || !actions(staff).contains(action)) return null;
        return switch (action) {
            case "accept" -> Phase.ACCEPTED;
            case "prepare" -> Phase.PREPARING;
            case "dispatch" -> Phase.DISPATCHED;
            case "complete" -> Phase.COMPLETED;
            case "cancel" -> Phase.CANCELLED;
            default -> null;
        };
    }
}
