# Workout motion checks

The library is an original animated trainer. It does not include paid exercise media or claim to be motion capture. Use [the exercise map](bsc-coverage.md) for movement-level references. For example, the [ACE seated curl](https://www.acefitness.org/resources/everyone/exercise-library/44/seated-biceps-curl/) and [ACE push-up](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/) informed the review of upper-arm position, wrist alignment and trunk support. Grip and support differ by variant.

## Foot placement and floor contact

The previous renderer turned shoes around world axes, even when a shin rotated out of that plane. This could invert a foot for a whole clip without tripping a frame-to-frame test. The current solver builds an ankle frame from the shin and the athlete's lateral axis. It preserves intended ankle motion where compatible, uses separate support for a flat sole, a toe and a trailing instep, and measures the shell's vertical extent before moving the ankle. Deep bends iterate the knee target when necessary. It runs only while generating animations, not on the phone.

Method references: [ozz foot IK](https://guillaumeblanc.github.io/ozz-animation/samples/foot_ik/) separates leg placement from ankle alignment, and [Power IK grounding](https://poweranimated.github.io/unreal/ground_node/) discusses contact, foot orientation and body adjustment. These are implementation references, not imported runtimes or validation of exercise technique.

The orientation tests compare the sole normal against the shin (58° limit), lateral heading against the athlete, and adjacent shoe axes (30°/frame limit). These are regression tolerances for this stylized rig, not anatomical prescriptions. Additional tests cover elbows, wrists, knees, support contact during climber switches, and static reversal in kneeling, prone and side-lying poses. After generating the scene files, run `node scripts/check-motion.mjs --verify-scenes` to verify the actual exported outsole transforms against the pose solver, including both feet.

## Bend, ball path and footwork

- Near full reach, the previous solver could put the elbow or knee directly on the line between its endpoints. That loses the bend direction. The studio now blends toward a bend guide at extension while keeping the grip or planted ankle fixed. For a discussion of the two-link singularity see [Simple Two Joint IK](https://theorangeduck.com/page/simple-two-joint).
- [Wesleyan Athletics Core II](https://static.athletics.wesleyan.edu/custompages/presto_import/strength/training_plans/Core_Training.pdf) distinguishes the centre chop between the legs from a diagonal chop toward the hip. The centre demo follows the moving shoulders, retains the two-handed grip and hinges into a wide stance. The slams have a separate release, a stationary ball on the floor and a pickup.
- [NSCA sprint mechanics](https://www.nsca.com/education/articles/kinetic-select/sprinting-mechanics-and-technique/) informed the split start, rear-foot departure, lean, opposed arm drive and increasing step length. The diagonal view shows both the lane and a fixed baseline. The demonstrations slow down the action to expose individual contacts.
- Run `node scripts/check-extension.mjs` for all clips, including the loop seam except at declared cuts. It flags near-straight (<5°) or folded (>157°) chains, stretched limbs, flips of the bend plane (>54°/frame), and abrupt flexion changes (>34°/frame). These are artist review thresholds for this rig, not coaching limits.
- Run `node scripts/check-drive.mjs` and `node scripts/check-chop.mjs` for movement-specific travel, posture, arm swing, camera, grip and contact gates. On regenerated scenes, `python scripts/check-skin.py swingchop chop slam sideslam bsc403` checks the ball sphere against the floor and sampled head, trunk and leg vertices. Minimum body clearance was 8.69 cm for the centre chop, 15.59 cm for the diagonal chop and at least 6.46 cm for the three slams.

## Reproduce from the project root

Use the studio setup in [the README](../README.md). In the prepared studio environment:

1. Run `node scripts/check-motion.mjs` for reach, compression, shoe clearance and handle or pad regressions.
2. Run `node scripts/check-contact.mjs` across the library. It tests frame continuity for large jumps (>17 cm or >35°/frame), dumbbell-to-leg clearance proxies, and planted supports for the sampled push-up family (0.3 cm tolerance). Only declared cuts may omit wrap-around. The report is in dist/court-athlete/contact-report.json.
3. Run `node scripts/studio.mjs hammer upSeatedDumbbellCurl pushup` then `python scripts/check-skin.py hammer upSeatedDumbbellCurl pushup`. Repeat in batches with the remaining exercise IDs. This checks head height before the renderer clips to the floor and signed distance between the main dumbbell plate cylinders and vertices mostly weighted to the thighs or calves. The scene data must be freshly exported.
4. Render with `python scripts/studio.py` and the same IDs, setting OUTPUT to a staging directory. Check normal speed and slow motion at both ends of a rep as well as through the middle. After promoting reviewed clips, run `node scripts/check-motion.mjs --verify-videos` with FFmpeg available. Verify the actual app export after rebuilding.

## Movement and support review

A plausible joint angle does not guarantee the athlete is demonstrating the right exercise. Check the support side, direction of travel, equipment and sequence against the exercise cues, including the start and return.

- [ACE side lunge](https://www.acefitness.org/resources/everyone/exercise-library/50/side-lunge/): the avatar steps wide before loading one side. The opposite leg stays long with the sole down. The hold pauses for about 2.2 seconds in a 5.4-second loop. This is a demonstration, not the prescribed duration.
- [Mayo Clinic lunge](https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/lunge/vid-20084662): examine the lead knee and foot together. For forward-lunge knee lifts the front foot stays planted while the *back* knee lifts; a reverse lunge moves the other foot.
- [ACE chest press](https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/) and [ACE bird dog](https://www.acefitness.org/resources/everyone/exercise-library/14/bird-dog/): check the support surface, distinguish the moving limbs and preserve control on the way down. In particular, a bar must not change width and a support hand cannot follow a pulling hand.
- [Kettlebell windmill](https://www.girlsgonestrong.com/blog/articles/exercise-spotlight-kettlebell-windmill/): tilt the shoulders independently of the planted legs. The weight tracks over the working shoulder and the free hand descends toward the other leg.
- The rig uses centimetres and a 30 Hz time base. Thresholds below are regression limits for this specific athlete. These references informed movement choices; they do not endorse or certify these videos.

Run these after any edits in addition to the library-wide tests above:

| Command | Checks |
| --- | --- |
| `node scripts/check-lateral.mjs` | 13 variants: hip shift, working knee, long opposite leg, flat soles at depth and hold stability. |
| `node scripts/check-stance.mjs` | 124 movements: stance, knee lift and reach direction, foot roll, support and overhead alignment. |
| `node scripts/check-support.mjs` | 25 demos: constant bar grips, stationary supports, hold intervals, diagonal crawling, and stepping rather than jumping. |
| `node scripts/check-drive.mjs` and `node scripts/check-chop.mjs` | Existing acceleration and central chop regression checks. |

## Current results

[Compare nine original and updated demonstrations](Trainer-Review.mp4). The first four are the half-kneeling overhead reach, Spiderman forearm plank, side plank and seated reverse fly.

- Rebuilt 877 loops and matching posters. All 78,118 frames passed the rig, extension, contact and exported-scene checks. Each MP4 was decoded and its frame count matched the exported motion.
- The shoulder solver carries each arm's bind orientation through its parent movement. A local volume correction reduces joint collapse; the renderer then redistributes high stretch near the shirt seam during overhead reaches. Across the 159 clips engaging this last step, the peak sampled edge-length ratio decreased in each clip. This is a mesh diagnostic, not an estimate of injury risk or an exercise rating.
- Checked 877 meshes for face height, 23,340 frames across 257 demos for solid dumbbell plate clearance against sampled leg vertices, and 11 medicine-ball arcs for ball clearance against the head, trunk and legs. Smallest sampled gaps were 0.36 cm (dumbbells) and 3.51 cm (medicine balls). The renderer and mesh audit use the same shoulder correction.
- Re-run `node scripts/check-anatomy.mjs` to check the support and motion paths, `node scripts/check-surface.mjs` for limb rotation and two-handed grip alignment, and `node scripts/check-motion.mjs --verify-scenes` after exporting all scenes. Run `scripts/check-skin.py` as above for the deformed mesh. Do not use a visual overlap on screen as proof of physical intersection, or a passing contact test as proof of a clear camera view.
- References: [ACE side plank](https://www.acefitness.org/resources/everyone/exercise-library/101/side-plank-with-straight-leg/), [BODi Spiderman plank](https://www.bodi.com/blog/spiderman-plank), [Sweat seated reverse fly](https://sweat.com/exercises/seated-bent-over-rear-delt-raise) and [Kavan on skinning artifacts](https://users.cs.utah.edu/~ladislav/dq/). The implementation is an original corrective layer, not a full dual-quaternion renderer.
- Limits: comparisons and visual review were sampled. The checks do not cover all clothing folds, every possible prop collision or whether each demonstration communicates every cue. Coach review remains necessary before relying on this library for instruction.

## Previous movement revision

- 877 motions, 78,031 frames. The joint, contact, extension and exported shoe checks passed. All 877 MP4s decoded with the expected frame count. All 877 rendered meshes were checked for face height; in 257 demos the tested dumbbell shapes had nonnegative clearance to sampled leg vertices in 23,328 frames. This does not check every piece of equipment against every part of the body.
- Review the footwork at normal playback speed, not just the poster. See the [nine before/after examples](Movement-Comparison.mp4).
- These checks cannot certify technique. Have a qualified coach review the exercise instructions and the full demonstrations before using them as coaching references.

## Previous revision

- All 877 motions / 77,509 frames passed the joint, contact and exported-scene checks. The 314 updated clips decoded with their expected frame counts (27,538 frames). The mountain climber cycle now has 59 frames so that one leg can support each switch.
- The previous shoe axes failed the 58° shin-to-sole check on 167 clips; the worst divergence was 179.43°. The revised maximum is 56.15°, the largest adjacent-frame shoe-axis step is 29.058°, and the maximum shoe-to-ankle offset is 0.06 cm. This measures the rig, not the accuracy of a person's form.
- 257 demos included the dumbbell geometry checked (23,142 frames). The minimum sampled leg clearance was 3.37 cm in the seated hammer curl and 1.20 cm in the seated dumbbell curl.
- These are regression screens, not a complete collision solver. They do not assess every triangle, every piece of equipment, technique suitability, or exercise prescription. Have a qualified coach review the demonstrations before publication, especially ballistic and loaded movements.
