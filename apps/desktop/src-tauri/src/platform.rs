use serde::Serialize;

#[cfg(target_os = "macos")]
pub const SHORTCUT_LABEL: &str = "Cmd+Shift+Space";
#[cfg(not(target_os = "macos"))]
pub const SHORTCUT_LABEL: &str = "Ctrl+Shift+Space";

/// What the overlay can really do on this operating system.
/// The frontend uses these flags to enable or disable overlay controls.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformCapabilities {
    pub transparent_overlay: bool,
    pub always_on_top: bool,
    pub click_through: bool,
    pub global_shortcut: bool,
    pub native_notifications: bool,
    pub notes: Vec<String>,
}

fn common_notes() -> Vec<String> {
    vec![
        format!("{SHORTCUT_LABEL} shows and hides the window."),
        format!(
            "Click-through makes the window ignore the mouse. Press {SHORTCUT_LABEL} twice to get back a normal clickable window."
        ),
    ]
}

pub fn overlay_capabilities() -> PlatformCapabilities {
    #[cfg(target_os = "windows")]
    {
        return PlatformCapabilities {
            transparent_overlay: true,
            always_on_top: true,
            click_through: true,
            global_shortcut: true,
            native_notifications: true,
            notes: common_notes(),
        };
    }

    #[cfg(target_os = "macos")]
    {
        let mut notes = common_notes();
        notes.push("macOS can ask for Accessibility permission for global shortcuts.".to_string());
        notes.push("Floating panel behavior is not enabled on this build.".to_string());
        return PlatformCapabilities {
            transparent_overlay: true,
            always_on_top: true,
            click_through: true,
            global_shortcut: true,
            native_notifications: true,
            notes,
        };
    }

    #[cfg(target_os = "linux")]
    {
        let wayland = std::env::var("WAYLAND_DISPLAY")
            .map(|v| !v.is_empty())
            .unwrap_or(false)
            || std::env::var("XDG_SESSION_TYPE")
                .map(|v| v.eq_ignore_ascii_case("wayland"))
                .unwrap_or(false);
        if wayland {
            return PlatformCapabilities {
                transparent_overlay: false,
                always_on_top: false,
                click_through: false,
                global_shortcut: true,
                native_notifications: true,
                notes: vec![
                    format!("{SHORTCUT_LABEL} shows and hides the window."),
                    "Wayland does not let apps force always-on-top, click-through or transparency. Use an X11 session for full overlay support.".to_string(),
                ],
            };
        }
        return PlatformCapabilities {
            transparent_overlay: true,
            always_on_top: true,
            click_through: true,
            global_shortcut: true,
            native_notifications: true,
            notes: common_notes(),
        };
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        return PlatformCapabilities {
            transparent_overlay: false,
            always_on_top: false,
            click_through: false,
            global_shortcut: false,
            native_notifications: false,
            notes: vec!["Overlay features are not supported on this platform.".to_string()],
        };
    }
}
