package boo.fini.widget;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Where the sun is over a place, and so what the light is doing there. The same sums as src/lib/dayparts.ts; nothing is looked up. */
final class Sun {
    /** First light, morning, day, golden, dusk, evening or night. */
    static String part(Instant when, double lat, double lng) {
        double days = when.toEpochMilli() / 86_400_000d - 10957.5, mean = Math.toRadians(357.529 + 0.98560028 * days);
        double along = Math.toRadians(280.459 + 0.98564736 * days + 1.915 * Math.sin(mean) + 0.02 * Math.sin(2 * mean)), tilt = Math.toRadians(23.439);
        double up = Math.asin(Math.sin(tilt) * Math.sin(along)), across = Math.toDegrees(Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along)));
        double turn = (((280.46061837 + 360.98564736629 * days + lng - across) % 360) + 540) % 360 - 180, north = Math.toRadians(lat);
        double height = Math.toDegrees(Math.asin(Math.sin(north) * Math.sin(up) + Math.cos(north) * Math.cos(up) * Math.cos(Math.toRadians(turn))));
        boolean rising = turn < 0;
        if (height < -7) return !rising && turn < 150 ? "evening" : "night";
        if (rising) return height < 3 ? "first" : turn < -15 ? "morning" : "day";
        return height < -0.8 ? "dusk" : height < 6 ? "golden" : "day";
    }

    /** How high it is, in degrees. */
    static double height(Instant when, double lat, double lng) {
        double days = when.toEpochMilli() / 86_400_000d - 10957.5, mean = Math.toRadians(357.529 + 0.98560028 * days);
        double along = Math.toRadians(280.459 + 0.98564736 * days + 1.915 * Math.sin(mean) + 0.02 * Math.sin(2 * mean)), tilt = Math.toRadians(23.439), north = Math.toRadians(lat);
        double up = Math.asin(Math.sin(tilt) * Math.sin(along)), across = Math.toDegrees(Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along)));
        return Math.toDegrees(Math.asin(Math.sin(north) * Math.sin(up) + Math.cos(north) * Math.cos(up) * Math.cos(Math.toRadians(280.46061837 + 360.98564736629 * days + lng - across))));
    }

    /** Which of the three paintings suits it. */
    static String painting(String part) {
        switch (part) {
            case "morning": case "day": return "day";
            case "evening": case "night": return "night";
            default: return "dusk";
        }
    }

    static boolean dark(String part) { return painting(part).equals("night"); }

    /** "lat,lng" as a town is saved, or null. */
    static double[] town(String value) {
        String[] at = value.split(",");
        if (at.length != 2) return null;
        try { return new double[] {Double.parseDouble(at[0].trim()), Double.parseDouble(at[1].trim())}; } catch (NumberFormatException e) { return null; }
    }

    /** In that town, or if there isn't one, roughly where the phone's clock is. It never asks where you are. */
    static String part(LocalDateTime now, double[] town) {
        ZoneId zone = ZoneId.systemDefault();
        Instant when = now.atZone(zone).toInstant();
        if (town != null) return part(when, town[0], town[1]);
        return part(when, latitude(zone.getId()), zone.getRules().getStandardOffset(when).getTotalSeconds() / 240d);
    }

    private static double latitude(String zone) {
        if (zone.matches(".*(Sao_Paulo|Argentina|Buenos|Santiago|Montevideo|Asuncion|La_Paz|Lima|Johannesburg|Harare|Maputo|Auckland).*")) return -30;
        switch (zone.split("/")[0]) {
            case "Europe": return 50;
            case "America": return 39;
            case "Asia": return 30;
            case "Africa": return 8;
            case "Australia": return -33;
            case "Pacific": return -15;
            case "Indian": return -12;
            default: return 45;
        }
    }

    private Sun() {}

    /** The dark end of the year, when it hangs coloured lights up. The same days as seasons.ts. */
    static boolean lightsUp(LocalDate d) {
        return (d.getMonthValue() == 12 && d.getDayOfMonth() >= 18) || (d.getMonthValue() == 1 && d.getDayOfMonth() <= 5);
    }
}
