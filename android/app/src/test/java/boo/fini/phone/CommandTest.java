package boo.fini.phone;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import boo.fini.phone.Command.Kind;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class CommandTest {
    private static void is(String said, Kind kind, String rest) {
        Command c = Command.parse(said, 600);
        assertEquals(said, kind + "|" + rest, c.kind + "|" + c.rest);
    }
    private static void num(String said, Kind kind, int n) {
        Command c = Command.parse(said, 600); // it is 10 in the morning
        assertEquals(said, kind + "|" + n, c.kind + "|" + c.number);
    }

    @Test public void music() {
        is("Play some Nina Simone", Kind.PLAY, "Nina Simone");
        is("Hey Finiboo, play Pause by Pitbull", Kind.PLAY, "Pause by Pitbull");
        is("Hey Fini, can you play Pause by Pitbull on Spotify please?", Kind.PLAY, "Pause by Pitbull");
        is("play", Kind.RESUME, ""); is("play music", Kind.RESUME, "");
        is("Pause", Kind.PAUSE, ""); is("stop the music", Kind.PAUSE, "");
        is("next", Kind.NEXT, ""); is("skip this song", Kind.NEXT, ""); is("play the next song", Kind.NEXT, "");
        is("go back", Kind.BACK, "");
        is("louder", Kind.LOUDER, ""); is("turn it up a bit", Kind.LOUDER, ""); is("turn the music down", Kind.QUIETER, "");
    }
    @Test public void people() {
        is("Call Sam", Kind.CALL, "Sam"); is("give Sam a ring", Kind.CALL, "Sam"); is("call mum back", Kind.CALL, "mum");
        is("Text Sam I'm late", Kind.TEXT, "Sam I'm late");
        is("send a message to Sam saying call me", Kind.TEXT, "Sam saying call me");
        is("send Sam a text saying I\u2019m here", Kind.TEXT, "Sam I'm here");
        is("send Sam a WhatsApp", Kind.WHATSAPP, "Sam"); is("WhatsApp Sam on my way", Kind.WHATSAPP, "Sam on my way");
        is("Reply that I'm on my way", Kind.REPLY, "I'm on my way"); is("reply", Kind.REPLY, "");
        is("tell her yes", Kind.REPLY, "yes"); is("what did they say?", Kind.READ, "");
        is("give me a minute", Kind.UNKNOWN, "give me a minute");
    }
    @Test public void therest() {
        is("Get me a taxi to Somerset House", Kind.TAXI, "Somerset House"); is("get me an Uber home", Kind.TAXI, "home"); is("order a taxi to 10 High Street", Kind.TAXI, "10 High Street"); is("taxi driver", Kind.UNKNOWN, "taxi driver");
        is("take me home", Kind.TAXI, "home"); is("I need a cab", Kind.TAXI, "");
        is("open maps", Kind.OPEN, "maps"); is("torch", Kind.TORCH_ON, ""); is("turn off the torch", Kind.TORCH_OFF, ""); is("torch off", Kind.TORCH_OFF, "");
        is("yes", Kind.YES, ""); is("no don't send it", Kind.NO, "");
    }
    @Test public void times() {
        num("wake me up at 8", Kind.ALARM, 480); num("wake me at 7:30", Kind.ALARM, 450); num("wake me at 2 p.m.", Kind.ALARM, 840);
        num("set an alarm for 8", Kind.ALARM, 1200); num("set an alarm for 11", Kind.ALARM, 660); num("set an alarm for 9", Kind.ALARM, 1260);
        num("set an alarm for 12 am", Kind.ALARM, 0); num("set an alarm for 12 pm", Kind.ALARM, 720); num("alarm at 18:15", Kind.ALARM, 1095);
        num("set an alarm for 8 at night", Kind.ALARM, 1200); num("set an alarm for 12 at night", Kind.ALARM, 0);
        num("set a timer for 5 minutes", Kind.TIMER, 300); num("set a 10 minute timer", Kind.TIMER, 600);
        num("timer for an hour and 20 minutes", Kind.TIMER, 4800); num("timer for half an hour", Kind.TIMER, 1800);
        is("set an alarm for whenever", Kind.UNKNOWN, "set an alarm for whenever");
    }
    @Test public void names() {
        List<String> c = Arrays.asList("Sam Smith", "Sam Jones", "Zo\u00eb", "Samantha", "Mum", "Mum Work");
        Names n = Names.find("Sam I'm late", c);
        assertEquals(Arrays.asList(0, 1), n.who); assertEquals("I'm late", n.message);
        n = Names.find("sam jones that I'm late", c);
        assertEquals(Arrays.asList(1), n.who); assertEquals("I'm late", n.message);
        assertEquals(Arrays.asList(2), Names.find("Zoe hi", c).who);
        assertEquals(Arrays.asList(4), Names.find("mum", c).who);
        assertTrue(Names.find("Sebastian hello", c).who.isEmpty());
        // Somebody who isn't there must never turn into somebody who is: the leftover word says so.
        assertEquals("Brown", Names.find("Sam Brown", c).message);
    }
}
