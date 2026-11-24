# Manual tracking and experimental evaluation

Reviewed 24 November 2026. This is an engineering and evaluation protocol. A production accuracy figure requires results from licensed, held-out footage with independently reviewed ground truth.

## Manual records and estimated movement

Record project and source media identity, the rights basis, a project-local track ID, the manually assigned subject or team if known, video presentation timestamp, normalized box, image dimensions and the provenance of each keyframe. Include the editor and amendment revision. Normalize over the decoded video rectangle after accounting for letterboxing or cropping. Team assignment and actor identity can remain unknown.

Between two reviewed keyframes in the same uninterrupted camera shot, linear interpolation at time t uses the fraction (t − t0)/(t1 − t0). Label interpolated points separately from observed keyframes. Preserve gaps at cuts, long occlusions, reversals, clock discontinuities and identity switches. Clip edits must preserve source-to-clip timestamp alignment. A browser seek based on nominal FPS is approximate on variable-frame-rate footage. Accurate frame addressing requires presentation timestamps or decoded frame metadata.

For a single stable camera view, estimate a planar image-to-pitch homography with at least four well-spread pitch-plane correspondences in general position. Use additional landmarks and independent held-out check points to report the error in metres. Record measured pitch dimensions, frame range, transform and calibration residuals. Recalibrate after cuts, pan or zoom. Map a player's ground-contact point, commonly the bottom-center of a visible box. Elevated balls cannot be localized in 3D by this plane transform. [OpenCV homography tutorial](https://docs.opencv.org/4.x/d9/dab/tutorial_homography.html)

Distance over one uninterrupted calibrated segment is the sum of Euclidean differences between successive pitch points. Interval speed equals segment displacement divided by positive elapsed seconds. Report missing duration, sampling interval, calibration error and any smoothing or outlier rule. Position jitter can inflate total distance, while low sampling or interpolation can miss changes of direction. Suppress metre and speed outputs when pitch scale, calibration or synchronization fails. Wyscout event points lack the temporal and off-ball coverage required for this measurement. [Public event methodology](https://doi.org/10.1038/s41597-019-0247-7)

## Experimental computer vision

A candidate CPU baseline starts from a manually identified region and tracks image features by pyramidal Lucas–Kanade optical flow. No pretrained weights are required for that baseline. Use forward/backward consistency, visibility and a manual correction interface. Store algorithm version and measurement residuals. A residual is an error in its reported unit. A calibrated success probability requires outcome-labelled examples and a separate validation study. Motion tracking alone does not identify a player, ball or referee. [OpenCV optical flow](https://docs.opencv.org/4.x/d4/dee/tutorial_optical_flow.html)

OpenCV's upstream library from 4.5.0 uses Apache 2.0. A shipping build needs its own exact version, third-party component manifest and notices. For any detector, check code licence, weight licence, training-data conditions and permitted distribution separately. Exclude unreviewed weights from installation, export and default runtime. Keep experimental models opt-in and report CPU/GPU hardware, model hash, inference time and memory consumption. [OpenCV licence](https://opencv.org/license/)

## Ground-truth protocol

1. Use footage and annotations whose rights cover the intended evaluation. Split by match and camera before calibration or tuning. Include wide and close views, occlusion, camera motion, set pieces, ball flight and similar team colours.
2. Establish an annotation guide, review disagreement and preserve held-out labels. Report matches, pitches, views, duration, tracks per class, sampling rates and excluded intervals. Independently label player, ball and referee performance.
3. Measure detection precision/recall under a documented box matching threshold. For association, report identity switches and HOTA with its detection and association components. Report separately by class and scenario. [HOTA paper](https://arxiv.org/abs/2009.07736)
4. Evaluate mapping against measured pitch coordinates with median and 95th-percentile position error. Evaluate derived pace and total distance against a synchronized, authorized reference. Record signed bias, error distribution and available time coverage. Calculate uncertainty by resampling matches when the sample permits.
5. Compare manual-only and machine-assisted sessions, recording minutes of correction per video minute and failed jobs on the target CPU. Report sample size, reviewer effort and unobserved cases beside any headline result. Set operating thresholds with the intended users after collecting evidence.

## FFmpeg availability and release conditions

On the audited Windows workstation, command lookup found neither ffmpeg.exe nor ffprobe.exe on PATH. A path inventory found a BlueStacks-bundled ffmpeg.exe but no matching probe executable in the searched installation directories. This evidence establishes no reviewed standalone toolchain for ScoutIQ. Before enabling export, select an operator-provided distribution, check the executable version/build configuration and its codec/notice obligations, and exercise synthetic authorized input through the real export job. The FFmpeg project explains how optional libraries and build flags change redistribution obligations. [FFmpeg legal guidance](https://ffmpeg.org/legal.html)
