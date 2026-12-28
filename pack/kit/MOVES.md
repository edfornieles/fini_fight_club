# Making your own moves

You need [Blender](https://www.blender.org) 4.4 or newer, which is free.

1. Open `fini_rig.blend`. If Blender asks, choose **Allow Execution**. That adds a **Fini** tab to the sidebar (press `N` to see it).
2. Pose the bones and add keyframes. The arms are short, so turning bones directly is usually easiest. If you'd rather drag hands and feet, slide **Arms IK** or **Legs IK** to 1.
3. Pick a face in the Fini tab. It changes on that frame and stays until the next one.
4. Name the action, such as `fin_my_move`, and press **Export clip for site**. Put the file in `moves/`.
5. Play it with `twix.play("my_move")`.

Keep a move under about half a megabyte, start and end on the same pose if it goes round and round, and let the game do the travelling: a walk stays on the spot.

The face is saved in the size of three small bones, so other programs can read it too: `EyeL_Ctrl`, `Mouth_Ctrl` and `EyeBrow_L_Ctrl`. A width of 1.3 means the third one down in that sheet, counting from zero.
