'use strict';

import * as assert from 'assert';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { before } from 'mocha';
import { tmpdir } from 'os';
import * as path from 'path';
import { applyReplacements } from '../shared/fileUtils';
import { ImportUpdate } from '../shared/importupdater';
import {
  configs,
  generateCorpus,
  getCorpusPath,
  getExtensionPath,
  IReplaceGroup,
  IToUpdate,
  loadGroups,
  makeFromContext,
  makeToContext,
} from './replacementCorpus';

function applyGroups(content: string, groupsToApply: IToUpdate[]): string {
  let updated = content;
  for (const group of groupsToApply) {
    updated = applyReplacements(
      updated,
      group.replacements.map((entry) => [new RegExp(entry.from, group.flags), entry.to]),
      group.skipStrings
    );
  }
  return updated;
}

function applyEntry(content: string, entry: IReplaceGroup, flags: string): string {
  const pattern = new RegExp(entry.from, flags);
  return content.replace(pattern, entry.to);
}

suite('Replacement idempotence', () => {
  test('literal parentheses are preserved in from-samples', () => {
    const cases: Array<[IReplaceGroup, string]> = [
      [
        { from: 'DriverStation.getAlliance\\(\\)', to: 'MatchState.getAlliance()' },
        'DriverStation.getAlliance()',
      ],
      [{ from: 'MathUtil.clamp\\(', to: 'Math.clamp(' }, 'MathUtil.clamp('],
      [{ from: '([ \\b{<!\\(])Pose2d(\\b)', to: '$1wpi::math::Pose2d$2' }, '(Pose2d'],
    ];

    for (const [entry, expected] of cases) {
      const context = makeFromContext(entry);
      assert.ok(context, `${entry.from} should generate a from-sample`);
      assert.ok(
        context.includes(expected),
        `${entry.from} should generate a sample containing ${expected}`
      );
    }
  });

  for (const config of configs) {
    suite(config.label, () => {
      let groups: IToUpdate[];

      before(async () => {
        groups = await loadGroups(config.replacementsFile);
        await mkdir(path.dirname(getCorpusPath(config)), { recursive: true });
        await writeFile(getCorpusPath(config), generateCorpus(groups, config.label), 'utf8');
      });

      test(`running importer ${config.label} replacements twice does not change files on second run`, async function () {
        this.timeout(60000);
        const corpus = await readFile(getCorpusPath(config), 'utf8');
        const tmp = await mkdtemp(path.join(tmpdir(), 'wpilib-replacement-idempotence-'));
        try {
          const srcDir = path.join(tmp, 'src');
          await mkdir(srcDir, { recursive: true });

          const filePath = path.join(srcDir, config.corpusFileName);
          await writeFile(filePath, corpus, 'utf8');

          const replacementsPath = path.join(
            getExtensionPath(),
            'resources',
            config.replacementsFile
          );

          assert.ok(
            await ImportUpdate(srcDir, replacementsPath),
            'First ImportUpdate should succeed'
          );
          const afterFirst = await readFile(filePath, 'utf8');
          assert.ok(
            await ImportUpdate(srcDir, replacementsPath),
            'Second ImportUpdate should succeed'
          );
          const afterSecond = await readFile(filePath, 'utf8');

          assert.strictEqual(
            afterSecond,
            afterFirst,
            `${config.label} replacements must be idempotent when ImportUpdate is run twice`
          );
        } finally {
          await rm(tmp, { recursive: true, force: true });
        }
      });

      test(`each ${config.label} replacement statement is idempotent`, () => {
        const failures: string[] = [];
        let checked = 0;

        for (let gi = 0; gi < groups.length; gi++) {
          const group = groups[gi];
          for (let ri = 0; ri < group.replacements.length; ri++) {
            const entry = group.replacements[ri];
            const label = `group ${gi} replacement ${ri} (${entry.from} -> ${JSON.stringify(entry.to)})`;

            try {
              // Case 1: already-converted/target context must remain stable under this statement.
              const toCtx = makeToContext(entry);
              const onceTo = applyEntry(toCtx, entry, group.flags);
              const twiceTo = applyEntry(onceTo, entry, group.flags);
              if (onceTo !== twiceTo) {
                failures.push(
                  `${label}: not idempotent on target-context\n--- once ---\n${onceTo}\n--- twice ---\n${twiceTo}`
                );
              }
              checked++;

              // Case 2: if we can synthesize a from-sample, applying this statement twice must be stable.
              const fromCtx = makeFromContext(entry);
              if (fromCtx) {
                const onceFrom = applyEntry(fromCtx, entry, group.flags);
                const twiceFrom = applyEntry(onceFrom, entry, group.flags);
                if (onceFrom !== twiceFrom) {
                  failures.push(
                    `${label}: not idempotent on from-sample\nFROM:\n${fromCtx}\n--- once ---\n${onceFrom}\n--- twice ---\n${twiceFrom}`
                  );
                }
                checked++;
              }
            } catch (e) {
              failures.push(`${label}: error evaluating statement: ${(e as Error).message}`);
            }
          }
        }

        assert.ok(checked > 0, 'Should check at least one replacement case');
        assert.deepStrictEqual(
          failures,
          [],
          `Found non-idempotent ${config.label} replacement statements:\n${failures.join('\n\n')}`
        );
      });

      test(`applying all ${config.label} replacements twice is idempotent in-memory`, () => {
        const corpus = generateCorpus(groups, config.label);
        const once = applyGroups(corpus, groups);
        const twice = applyGroups(once, groups);
        assert.strictEqual(
          twice,
          once,
          `Applying all ${config.label} replacement groups twice must be stable`
        );
      });
    });
  }
});

suite('Replacement results', () => {
  // Each case is 2026 code and what every rule together should turn it into.
  const cases: Record<string, Array<[name: string, from: string, to: string]>> = {
    Java: [
      [
        'data log package',
        'import edu.wpi.first.util.datalog.DataLog;',
        'import org.wpilib.datalog.DataLog;',
      ],
      [
        'nested DriverStation import does not add the whole import block',
        'import edu.wpi.first.wpilibj.DriverStation.Alliance;',
        'import org.wpilib.driverstation.Alliance;',
      ],
      [
        'only live duplicate imports are removed',
        '// import edu.wpi.first.units.Units;\n/*\nimport edu.wpi.first.units.Units;\n*/\nimport edu.wpi.first.units.Units;\nimport edu.wpi.first.units.Units;\n',
        '// import org.wpilib.units.Units;\n/*\nimport org.wpilib.units.Units;\n*/\nimport org.wpilib.units.Units;\n',
      ],
      [
        'moved shapes',
        'import edu.wpi.first.math.geometry.Rectangle2d;',
        'import org.wpilib.math.shape.Rectangle2d;',
      ],
      [
        'constants',
        'f(Rotation2d.kZero, DebounceType.kBoth, ModuleType.kRev, AllianceStationID.Blue1);',
        'f(Rotation2d.ZERO, DebounceType.BOTH, ModuleType.REV, AllianceStationID.BLUE_1);',
      ],
      [
        'color names that start with another color name',
        'f(Color.kOrange, Color.kOrangeRed, Color.kLimeGreen);',
        'f(Color.ORANGE, Color.ORANGE_RED, Color.LIME_GREEN);',
      ],
      [
        'constants of other classes are not colors',
        'RGBWColor kWhite = RGBWColor.kWhite;',
        'RGBWColor kWhite = RGBWColor.kWhite;',
      ],
      [
        'team names that contain a WPILib name',
        'f(LEDColorOrder.kRGB, MatchType.NoneSelected, MyMathUtil.clamp(1), MyUnits.metersToInches(1), mytestInit(), new CommandPS4ControllerIO());',
        'f(LEDColorOrder.kRGB, MatchType.NoneSelected, MyMathUtil.clamp(1), MyUnits.metersToInches(1), mytestInit(), new CommandPS4ControllerIO());',
      ],
      [
        'motors',
        'f(DCMotor.getNEO(1), getNEO550(2), MyDCMotor.getNEO(1), motors.getNEO550(2));',
        'f(DCMotor.getNeo(1), getNeo550(2), MyDCMotor.getNEO(1), motors.getNEO550(2));',
      ],
      [
        'alliance cases',
        'switch (alliance) { case Red: a(); case Blue: b(); } switch (mode) { case Red: c(); }',
        'switch (alliance) { case RED: a(); case BLUE: b(); } switch (mode) { case Red: c(); }',
      ],
      [
        'imported button constants',
        'import edu.wpi.first.wpilibj.XboxController.Button;\nf(Button.kBack.value, Other.kBack);',
        'import org.wpilib.driverstation.XboxController.Button;\nf(Button.VIEW.value, Other.kBack);',
      ],
      [
        'method references',
        'f(DriverStation::getAlliance, DriverStation::isTest, Timer::getFPGATimestamp);',
        'f(MatchState::getAlliance, RobotState::isUtility, Timer::getMonotonicTimestamp);',
      ],
      [
        'swerve names',
        'SwerveModuleState[] s = k.toSwerveModuleStates(v); f(k::toWheelSpeeds, k.toWheelSpeeds(v));',
        'SwerveModuleVelocity[] s = k.toSwerveModuleVelocities(v); f(k::toWheelVelocities, k.toWheelVelocities(v));',
      ],
      [
        'field relative speeds',
        'ChassisSpeeds.fromFieldRelativeSpeeds(f(a, b), c, d, Rotation2d.fromDegrees(g(e)));',
        'new ChassisVelocities(f(a, b), c, d).toRobotRelative(Rotation2d.fromDegrees(g(e)));',
      ],
      ['discretize', 'ChassisSpeeds.discretize(speeds, 0.02);', 'speeds.discretize(0.02);'],
      [
        'field names with units',
        'SwerveModulePosition p; f(p.distanceMeters, odometry.getPoseMeters());',
        'SwerveModulePosition p; f(p.distance, odometry.getPose());',
      ],
      [
        'record accessors are not WPILib fields',
        'f(params.speedMetersPerSecond(), inputs.distanceMeters);',
        'f(params.speedMetersPerSecond(), inputs.distanceMeters);',
      ],
      [
        'simulation getters keep their units',
        'DCMotorSim sim; f(sim.getAngularPositionRotations(), other.getAngularPositionRotations());',
        'DCMotorSim sim; f((sim.getAngularPosition() / (2 * Math.PI)), other.getAngularPositionRotations());',
      ],
      [
        'command controller triggers',
        'CommandXboxController c; Timer t; c.start().or(c.povUp()); t.start();',
        'CommandXboxController c; Timer t; c.menu().or(c.dpadUp()); t.start();',
      ],
      [
        'chooser',
        'SendableChooser<Command> c; c.addOption("A", a); SmartDashboard.putData("Auto", c); logged.addOption("B", b);',
        'Selectable<Command> c; c.add("A", a); Tunables.publish("Auto", c); logged.addOption("B", b);',
      ],
      [
        'text in strings',
        'log("Drive/ChassisSpeeds", new ChassisSpeeds()); log("SwerveModuleState");',
        'log("Drive/ChassisSpeeds", new ChassisVelocities()); log("SwerveModuleState");',
      ],
      [
        'strings with quotes, text blocks and quotes outside strings',
        'log("a \\" Timer.getFPGATimestamp()", \'"\', new ChassisSpeeds()); // don\'t "\nf("""\nChassisSpeeds "x"\n""", new ChassisSpeeds());',
        'log("a \\" Timer.getFPGATimestamp()", \'"\', new ChassisVelocities()); // don\'t "\nf("""\nChassisSpeeds "x"\n""", new ChassisVelocities());',
      ],
      [
        'names that contain ChassisSpeeds',
        'sample.getChassisSpeeds(); class ChassisSpeedsLimiter {}',
        'sample.getChassisSpeeds(); class ChassisSpeedsLimiter {}',
      ],
      [
        'names that contain other WPILib names',
        'kAprilTagFieldLayout = loadAprilTagFieldLayout(); log("forAlliance(Red)");',
        'kAprilTagFieldLayout = loadAprilTagFieldLayout(); log("forAlliance(Red)");',
      ],
      [
        'WPILib encoder',
        'import edu.wpi.first.wpilibj.Encoder;\nEncoder e = new Encoder(0, 1); log("Encoder");',
        'import org.wpilib.hardware.rotation.QuadratureEncoder;\nQuadratureEncoder e = new QuadratureEncoder(0, 1); log("Encoder");',
      ],
      [
        'other encoders',
        'import frc.lib.Encoder;\nEncoder e = module.encoder();',
        'import frc.lib.Encoder;\nEncoder e = module.encoder();',
      ],
      [
        'command controller buttons',
        'f(m_driver\n.start()\n.and(m_driver.back())); m_thread.start(); CommandXboxController m_driver;',
        'f(m_driver\n.menu()\n.and(m_driver.view())); m_thread.start(); CommandXboxController m_driver;',
      ],
      [
        'only Xbox controllers rename back and start',
        'CommandXboxController a; CommandGamepad b; Panel c; a.back().onTrue(x); b.back().onTrue(x); b.start().onTrue(x); c.start().onTrue(x); d.start().onTrue(x);',
        'CommandXboxController a; CommandGamepad b; Panel c; a.view().onTrue(x); b.back().onTrue(x); b.start().onTrue(x); c.start().onTrue(x); d.start().onTrue(x);',
      ],
      [
        'only Xbox controllers rename the back and start button getters',
        'XboxController a; Gamepad b; f(a.getBackButton(), a::getStartButtonPressed, b.getBackButton(), b::getStartButtonPressed);',
        'XboxController a; Gamepad b; f(a.getViewButton(), a::getMenuButtonPressed, b.getBackButton(), b::getStartButtonPressed);',
      ],
      [
        'buttons read through getHID',
        'var a = new CommandXboxController(0); CommandGamepad b; f(a.getHID().getBackButton(), b.getHID().getBackButton());',
        'var a = new CommandXboxController(0); CommandGamepad b; f(a.getHID().getViewButton(), b.getHID().getBackButton());',
      ],
      [
        'simulated controllers',
        'XboxControllerSim a; GamepadSim b; a.setLeftTriggerAxis(1); b.setLeftTriggerAxis(1); a.setStartButton(true); b.setStartButton(true);',
        'XboxControllerSim a; GamepadSim b; a.setLeftTrigger(1); b.setLeftTriggerAxis(1); a.setMenuButton(true); b.setStartButton(true);',
      ],
      [
        'thread priority no longer takes a real-time flag',
        'Threads.setCurrentThreadPriority(true, 99); Threads.setCurrentThreadPriority(false, 10);',
        'Threads.setCurrentThreadPriority(99); Threads.setCurrentThreadPriority(0);',
      ],
      [
        "a team's own RobotState",
        'import frc.lib.RobotState;\nimport edu.wpi.first.wpilibj.DriverStation;\nRobotState s; if (DriverStation.isTest()) s.update(DriverStation.getAlliance());',
        'import frc.lib.RobotState;\nimport org.wpilib.driverstation.MatchState;\nimport org.wpilib.driverstation.Alliance;\nimport org.wpilib.driverstation.MatchType;\nimport org.wpilib.driverstation.DriverStationErrors;\nimport org.wpilib.driverstation.DriverStation;\nRobotState s; if (org.wpilib.driverstation.RobotState.isUtility()) s.update(MatchState.getAlliance());',
      ],
      [
        "a team's own Alliance",
        'import edu.wpi.first.wpilibj.DriverStation;\npublic class Alliance { boolean red(DriverStation.Alliance a) { return a == DriverStation.Alliance.Red; } }',
        'import org.wpilib.driverstation.MatchState;\nimport org.wpilib.driverstation.RobotState;\nimport org.wpilib.driverstation.MatchType;\nimport org.wpilib.driverstation.DriverStationErrors;\nimport org.wpilib.driverstation.DriverStation;\npublic class Alliance { boolean red(org.wpilib.driverstation.Alliance a) { return a == org.wpilib.driverstation.Alliance.RED; } }',
      ],
      [
        'arrays on the dashboard',
        'SmartDashboard.putNumberArray("a", b);',
        'Telemetry.log("a", b);',
      ],
      [
        'AprilTag',
        'import edu.wpi.first.apriltag.AprilTag;\nfor (AprilTag tag : tags) f(tag.ID, tag.pose, robot.pose);',
        'import org.wpilib.fields.FieldTag;\nfor (FieldTag tag : tags) f(tag.getID(), tag.getPose(), robot.pose);',
      ],
      [
        "a team's own AprilTag",
        'import frc.robot.AprilTag;\nAprilTag tag; f(tag.pose);',
        'import frc.robot.AprilTag;\nAprilTag tag; f(tag.pose);',
      ],
    ],
    'C++': [
      [
        'headers',
        '#include <networktables/DoubleTopic.h>\n#include "wpi/json.h"\n#include <wpi/DataLog.h>\n#include <wpinet/WebServer.h>',
        '#include <wpi/nt/DoubleTopic.hpp>\n#include "wpi/util/json.hpp"\n#include <wpi/datalog/DataLog.hpp>\n#include <wpi/net/WebServer.hpp>',
      ],
      [
        'math headers',
        '#include <frc/kinematics/SwerveModuleState.h>\n#include <frc/kinematics/ChassisSpeeds.h>\n#include <frc/interpolation/TimeInterpolatableBuffer.h>',
        '#include <wpi/math/kinematics/SwerveModuleVelocity.hpp>\n#include <wpi/math/kinematics/ChassisVelocities.hpp>\n#include <wpi/math/interpolation/TimeInterpolatableBuffer.hpp>',
      ],
      [
        'the field layout header no longer includes the list of fields',
        '#include <frc/apriltag/AprilTagFieldLayout.h>',
        '#include <wpi/fields/Field.hpp>\n#include <wpi/fields/fields.hpp>',
      ],
      [
        'team headers that contain a WPILib name',
        '#include "RobotXRP.h"\n#include "myunits/foo.h"\n#include "units/foo.hpp"\n#include "team_ntcore.h"',
        '#include "RobotXRP.h"\n#include "myunits/foo.h"\n#include "units/foo.hpp"\n#include "team_ntcore.h"',
      ],
      [
        'team names that contain a WPILib name',
        'f(RGBWColor::kWhite, LEDColorOrder::kRGB, MyDCMotor::NEO(1), MyDriverStation::IsEnabled(), myfrc::Foo());',
        'f(RGBWColor::kWhite, LEDColorOrder::kRGB, MyDCMotor::NEO(1), MyDriverStation::IsEnabled(), myfrc::Foo());',
      ],
      [
        'classes that share a prefix',
        'frc::RomiGyro g; frc::XRPServo s; frc::AprilTagDetector d; frc::AprilTagField f = frc::AprilTagField::k2024Crescendo;',
        'wpi::romi::RomiGyro g; wpi::xrp::XRPServo s; wpi::apriltag::AprilTagDetector d; wpi::fields::FieldId f = wpi::fields::FieldId::FRC_2024_CRESCENDO;',
      ],
      [
        'namespaces',
        'using namespace frc2::cmd; std::vector<nt::DoublePublisher> p; frc::Twist2d t; wpi::WebServer& w;',
        'using namespace wpi::cmd; std::vector<wpi::nt::DoublePublisher> p; wpi::math::Twist2d t; wpi::net::WebServer& w;',
      ],
      [
        'alliance',
        'frc::DriverStation::Alliance a = frc::DriverStation::Alliance::kRed; b = frc::DriverStation::kBlue;',
        'wpi::Alliance a = wpi::Alliance::RED; b = wpi::Alliance::BLUE;',
      ],
      [
        'swerve names',
        'frc::SwerveModuleState s = k.ToSwerveModuleStates(v)[0]; auto w = d.ToWheelSpeeds(v);',
        'wpi::math::SwerveModuleVelocity s = k.ToSwerveModuleVelocities(v)[0]; auto w = d.ToWheelVelocities(v);',
      ],
      [
        'module speeds',
        'std::array<frc::SwerveModuleState, 4> states; f(states[i].speed, motors[i].speed);',
        'std::array<wpi::math::SwerveModuleVelocity, 4> states; f(states[i].velocity, motors[i].speed);',
      ],
      [
        'alerts',
        'frc::Alert a{"text", frc::Alert::AlertType::kWarning};',
        'wpi::util::Alert a{"text", wpi::util::Alert::Level::MEDIUM};',
      ],
      [
        'field relative speeds',
        'frc::ChassisSpeeds::FromFieldRelativeSpeeds(x, y * f(a, b), 0_rad_per_s, frc::Rotation2d{h});',
        'wpi::math::ChassisVelocities{x, y * f(a, b), 0_rad_per_s}.ToRobotRelative(wpi::math::Rotation2d{h});',
      ],
      [
        'discretize',
        'auto s = frc::ChassisSpeeds::Discretize(speeds, 20_ms);',
        'auto s = speeds.Discretize(20_ms);',
      ],
      [
        'joystick counts are not bit masks',
        'for (int i = 1; i <= hid.GetButtonCount(); i++) {}',
        'for (int i = 1; i <= hid.GetButtonsMaximumIndex(); i++) {}',
      ],
      [
        'text in strings',
        'Log("Pigeon Rotation2d", frc::Rotation2d{}); // Rotation2d',
        'Log("Pigeon Rotation2d", wpi::math::Rotation2d{}); // wpi::math::Rotation2d',
      ],
      [
        'raw strings, and includes are still updated',
        '#include "frc/Timer.h"\nLog(R"(frc::Timer "Pose2d")", 1\'000, frc::Timer{});',
        '#include "wpi/system/Timer.hpp"\nLog(R"(frc::Timer "Pose2d")", 1\'000, wpi::Timer{});',
      ],
      [
        'names that contain other WPILib names',
        'void Robot::AutonomousInit() { m_tracker.OnAutonomousInit(); }',
        'void Robot::AutonomousStart() { m_tracker.OnAutonomousInit(); }',
      ],
      [
        'team functions',
        'inline double ApplyDeadband(double value) { return frc::ApplyDeadband(value, 0.1); }',
        'inline double ApplyDeadband(double value) { return wpi::math::ApplyDeadband(value, 0.1); }',
      ],
      [
        "a team's own hal folder",
        '#include <hal/HAL.h>\n#include "hal/IntakeHAL.h"',
        '#include <wpi/hal/HAL.h>\n#include "hal/IntakeHAL.h"',
      ],
      [
        'fmt is replaced by the standard library',
        '#include <fmt/format.h>\nauto s = fmt::format("{}", 1);',
        '#include <format>\n#include <print>\nauto s = std::format("{}", 1);',
      ],
      [
        'controller buttons and axes',
        'm_xbox->GetStartButtonPressed(); m_driver.Back().OnTrue(a); m_timer.Start(); frc::XboxController::Axis::kLeftX; frc::XboxController* m_xbox; frc2::CommandXboxController m_driver{0};',
        'm_xbox->GetMenuButtonPressed(); m_driver.View().OnTrue(a); m_timer.Start(); wpi::XboxController::Axis::LEFT_X; wpi::XboxController* m_xbox; wpi::cmd::CommandXboxController m_driver{0};',
      ],
      [
        'only Xbox controllers rename back and start',
        'wpi::cmd::CommandGamepad a{0}; wpi::Gamepad b{1}; a.Start().OnTrue(x); b.GetBackButton(); wpi::cmd::Trigger t = a.Back(); c.Start().OnTrue(x);',
        'wpi::cmd::CommandGamepad a{0}; wpi::Gamepad b{1}; a.Start().OnTrue(x); b.GetBackButton(); wpi::cmd::Trigger t = a.Back(); c.Start().OnTrue(x);',
      ],
      [
        'thread priority no longer takes a real-time flag',
        'frc::SetCurrentThreadPriority(true, 15);',
        'wpi::SetCurrentThreadPriority(15);',
      ],
      [
        'LED pattern speeds',
        'm_rainbow.ScrollAtAbsoluteSpeed(1_mps, kSpacing);',
        'm_rainbow.ScrollAtAbsoluteVelocity(1_mps, kSpacing);',
      ],
      [
        'using namespace frc',
        '#include <frc/geometry/Pose2d.h>\nusing namespace frc;\nPose2d p;',
        '#include <wpi/math/geometry/Pose2d.hpp>\nusing namespace wpi;\nusing namespace wpi::math;\nPose2d p;',
      ],
      [
        'using namespace frc with a quoted include',
        '#include "frc/MathUtil.h"\nvoid f() {\n  using namespace frc;\n  InputModulus(1, 0, 2);\n}',
        '#include "wpi/math/util/MathUtil.hpp"\nvoid f() {\n  using namespace wpi;\n  using namespace wpi::math;\n  wpi::math::InputModulus(1, 0, 2);\n}',
      ],
      [
        'commented using namespace frc',
        '#include <frc/geometry/Pose2d.h>\n// using namespace frc;\nint x;',
        '#include <wpi/math/geometry/Pose2d.hpp>\n// using namespace wpi;\nint x;',
      ],
      [
        'forward declarations',
        'namespace frc {\nclass Joystick;\n}\nnamespace frc { class Pose2d; }\nnamespace frc { void TeamCode(); }',
        'namespace wpi {\nclass Joystick;\n}\nnamespace wpi::math { class Pose2d; }\nnamespace frc { void TeamCode(); }',
      ],
      ['warnings', 'FRC_ReportWarning("low {}", volts);', 'WPILIB_ReportWarning("low {}", volts);'],
      [
        'copied module states',
        'void Set(const frc::SwerveModuleState& ref) { auto state = ref; state.speed *= 2; motor.speed = 1; }',
        'void Set(const wpi::math::SwerveModuleVelocity& ref) { auto state = ref; state.velocity *= 2; motor.speed = 1; }',
      ],
      [
        'arrays on the dashboard',
        'frc::SmartDashboard::PutNumberArray("a", b);',
        'wpi::telemetry::Log("a", b);',
      ],
      [
        'AprilTag',
        '#include <frc/apriltag/AprilTag.h>\nstd::vector<frc::AprilTag> tags;',
        '#include <wpi/fields/FieldTag.hpp>\nstd::vector<wpi::fields::FieldTag> tags;',
      ],
      [
        'module states passed by reference',
        'void Log(const std::array<frc::SwerveModuleState, 4> &value, frc::SwerveModuleState &s) { f(value[i].speed, s.speed, motor.speed); }',
        'void Log(const std::array<wpi::math::SwerveModuleVelocity, 4> &value, wpi::math::SwerveModuleVelocity &s) { f(value[i].velocity, s.velocity, motor.speed); }',
      ],
    ],
  };

  for (const config of configs) {
    suite(config.label, () => {
      let groups: IToUpdate[];

      before(async () => {
        groups = await loadGroups(config.replacementsFile);
      });

      for (const [name, from, to] of cases[config.label]) {
        test(name, () => {
          assert.strictEqual(applyGroups(from, groups), to);
          assert.strictEqual(applyGroups(to, groups), to, 'a second run must not change anything');
        });
      }
    });
  }
});
