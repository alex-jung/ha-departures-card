import { css, html, LitElement, nothing, PropertyValues } from "lit";
import { state, property, customElement } from "lit/decorators.js";
import { CardOrientation, CardTheme, Config, LayoutCell } from "../types";
import { HomeAssistant, fireEvent, LovelaceCardEditor } from "custom-card-helpers";
import "./departures-entity-editor";
import { localize } from "../locales/localize";

import { mdiGestureTap, mdiPlus } from "@mdi/js";
import { cardStyles, contentCore } from "../styles";
import { EntityTab } from "./entity-tab";
import { mdiTableRow, mdiPalette, mdiFormatListBulleted, mdiAnimation } from "@mdi/js";
import { AnimatePreset, animatePresets } from "../animate-presets";
import { hasFixedGridHeight, isMapPopupEnabled } from "../helpers";
import { DEFAULT_ARRIVAL_OFFSET, DEFAULT_DEPARTURE_ANIMATION, DEFAULT_DEPARTURES_TO_SHOW, DEFAULT_SCROLL_BACK_TIMEOUT, LAYOUT_HORIZONTAL, LAYOUT_VERTICAL } from "../constants";

@customElement("departures-card-editor")
export class DeparturesCardEditor extends LitElement implements LovelaceCardEditor {
  static styles = [
    cardStyles,
    contentCore,
    css`
      .entity-editor-content {
        border: 1px solid var(--divider-color);
        padding: 10px;
      }
      .toolbar {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
      }
      ha-form {
        display: block;
        padding: 10px;
      }
      ha-expansion-panel {
        margin-top: 20px;
      }
      ha-tab-group {
        flex: 1;
        margin-right: 5px;
        max-width: 400px;
      }
    `,
  ];
  @property({ attribute: false })
  public hass!: HomeAssistant;

  @state()
  private _config?: Config;

  @state()
  private _tabs: EntityTab[] = [];

  @state()
  private _currTab: string = "1";

  public connectedCallback(): void {
    super.connectedCallback();

    this._renderAnimatePreview();
  }

  protected updated(_changedProperties: PropertyValues): void {
    super.updated(_changedProperties);

    this._renderAnimatePreview();
  }

  public setConfig(config: Config) {
    let newConfig = { ...config };

    if (typeof config.layout === "string") {
      newConfig = { ...newConfig, layout: (config.layout as string).split(" ") };
    }
    if (config.arrivalTimeOffset == undefined) {
      newConfig = { ...newConfig, arrivalTimeOffset: DEFAULT_ARRIVAL_OFFSET };
      console.warn("No arrivalTimeOffset found, set default value");
    }
    if (config.departureAnimation == undefined) {
      newConfig = { ...newConfig, departureAnimation: DEFAULT_DEPARTURE_ANIMATION };
      console.warn("No departureAnimation found, set default value");
    }
    if (config.departuresToShow == undefined) {
      newConfig = { ...newConfig, departuresToShow: DEFAULT_DEPARTURES_TO_SHOW };
      console.warn("No departuresToShow found, set default value");
    }
    if (config.scrollBackTimeout == undefined) {
      newConfig = { ...newConfig, scrollBackTimeout: DEFAULT_SCROLL_BACK_TIMEOUT };
      console.warn("No scrollBackTimeout found, set default value");
    }

    this._config = newConfig;

    console.debug("Set config in card editor", this._config);

    this._tabs = config.entities?.map((config, index) => new EntityTab(Number(index + 1), config)) || [];
  }

  private _schemaGeneral = (showCardHeader: boolean) => [
    {
      name: "showCardHeader",
      selector: { boolean: {} },
    },
    ...(showCardHeader
      ? [
          {
            name: "",
            type: "grid",
            column_min_width: "100px",
            schema: [
              {
                name: "title",
                required: false,
                selector: { text: {} },
              },
              { name: "icon", required: false, selector: { icon: {} } },
            ],
          },
        ]
      : []),
  ];

  private _schemaDesign = (localize: Function, orientation: CardOrientation, limitEntities: boolean, countEntities: number, fixedHeight: boolean) => [
    {
      name: "cardOrientation",
      required: true,
      selector: {
        select: {
          mode: "box",
          options: [
            {
              label: localize({ name: "orientationOptions.vertical" }),
              value: CardOrientation.VERTICAL,
              description: localize({ name: "cardOrientationVerticalDescription" }),
            },
            {
              label: localize({ name: "orientationOptions.horizontal" }),
              value: CardOrientation.HORIZONTAL,
              description: localize({ name: "cardOrientationHorizontalDescription" }),
            },
          ],
        },
      },
    },
    {
      name: "theme",
      type: "select",
      required: true,
      selector: {
        select: {
          options: [
            {
              label: localize({ name: "themeOptions.basic" }),
              value: CardTheme.BASIC,
            },
            {
              label: localize({ name: "themeOptions.black-white" }),
              value: CardTheme.BLACK_WHITE,
            },
            {
              label: localize({ name: "themeOptions.blue-ocean" }),
              value: CardTheme.BLUE_OCEAN,
            },
            {
              label: localize({ name: "themeOptions.cappucino" }),
              value: CardTheme.CAPPUCINO,
            },
            {
              label: localize({ name: "themeOptions.dark" }),
              value: CardTheme.DARK,
            },
            {
              label: localize({ name: "themeOptions.forest" }),
              value: CardTheme.FOREST,
            },
            {
              label: localize({ name: "themeOptions.mint" }),
              value: CardTheme.MINT,
            },
            {
              label: localize({ name: "themeOptions.nord" }),
              value: CardTheme.NORD,
            },
            {
              label: localize({ name: "themeOptions.sunset" }),
              value: CardTheme.SUNSET,
            },
          ],
          mode: "dropdown",
        },
      },
    },
    {
      name: "showListHeader",
      selector: { boolean: {} },
    },
    {
      name: "showMapPopup",
      selector: { boolean: {} },
    },
    ...(orientation == CardOrientation.VERTICAL
      ? [
          {
            name: "showScrollButtons",
            selector: { boolean: {} },
          },
          {
            name: "scrollBackTimeout",
            selector: {
              number: {
                min: 0,
                max: 20,
                step: 1,
                mode: "slider",
              },
            },
          },
        ]
      : [
          {
            name: "sortDepartures",
            selector: { boolean: {} },
          },
          {
            name: "limitEntities",
            selector: { boolean: {} },
          },
          ...(limitEntities
            ? [
                {
                  name: "entitiesToShow",
                  selector: {
                    number: {
                      min: 1,
                      max: countEntities,
                      step: 1,
                      mode: "slider",
                    },
                  },
                },
              ]
            : []),
        ]),
    {
      name: "departuresToShow",
      // in a sections view with a fixed number of rows the height is defined by the grid
      disabled: fixedHeight,
      helperKey: fixedHeight ? "departuresToShowFixedHeight" : undefined,
      selector: {
        number: {
          min: 1,
          max: 20,
          step: 1,
          mode: "slider",
        },
      },
    },
    {
      name: "entitiesFilter",
      selector: {
        number: {
          min: 0,
          max: 30,
          step: 1,
          mode: "slider",
        },
      },
    },
  ];

  private _schemaLayout = (localize: Function, layout: Array<string>, orientation: CardOrientation) => [
    {
      name: "layout",
      selector: {
        select: {
          reorder: true,
          multiple: true,
          custom_value: false,
          options: [
            LayoutCell.STATION_NAME,
            LayoutCell.ICON,
            LayoutCell.LINE,
            LayoutCell.DESTINATION,
            LayoutCell.PLANNED_TIME,
            LayoutCell.ESTIMATED_TIME,
            LayoutCell.TIME_DIFF,
            LayoutCell.DELAY,
          ].map((cellName) => {
            return { value: cellName, label: localize({ name: `layout-cells.${cellName}` }) };
          }),
          default: [LayoutCell.ICON, LayoutCell.DESTINATION],
        },
      },
    },
    ...(layout.length > 0
      ? [
          {
            type: "constant",
            name: "cellWidths",
            required: true,
          },
          {
            name: "cellWidths",
            type: "grid",
            schema: layout.map((cell) => {
              const defaultWidths = orientation === CardOrientation.HORIZONTAL ? LAYOUT_HORIZONTAL : LAYOUT_VERTICAL;
              return {
                name: cell,
                description: { suggested_value: defaultWidths.get(cell) ?? "" },
                selector: { text: {} },
              };
            }),
          },
        ]
      : []),
  ];

  private _schemaAnimation = (localize: Function) => [
    {
      name: "departureIcon",
      required: false,
      selector: { icon: {} },
    },
    {
      name: "animateLine",
      required: false,
      selector: { boolean: {} },
    },
    {
      name: "arrivalTimeOffset",
      selector: {
        number: {
          min: 0,
          max: 60,
          step: 1,
          mode: "slider",
        },
      },
    },
    {
      name: "departureAnimation",
      type: "select",
      required: true,
      selector: {
        select: {
          options: [
            { value: "none", label: localize({ name: "noAnimation" }) },
            { value: "bounce", label: localize({ name: "animationOptions.bounce" }) },
            { value: "flash", label: localize({ name: "animationOptions.flash" }) },
            { value: "shakeX", label: localize({ name: "animationOptions.shakeX" }) },
            { value: "shakeY", label: localize({ name: "animationOptions.shakeY" }) },
            { value: "fadeIn", label: localize({ name: "animationOptions.fadeIn" }) },
            { value: "fadeOut", label: localize({ name: "animationOptions.fadeOut" }) },
            { value: "zoomIn", label: localize({ name: "animationOptions.zoomIn" }) },
            { value: "zoomOut", label: localize({ name: "animationOptions.zoomOut" }) },
            { value: "flipInX", label: localize({ name: "animationOptions.flipInX" }) },
            { value: "flipOutX", label: localize({ name: "animationOptions.flipOutX" }) },
          ],
          mode: "dropdown",
          default: "none",
        },
      },
    },
    {
      name: "departureAnimationDuration",
      selector: {
        number: {
          min: 0,
          max: 10000,
          step: 100,
          default: 100,
          mode: "slider",
        },
      },
    },
  ];

  private _schemaInteractions = () => [
    {
      name: "tap_action",
      selector: {
        ui_action: {
          actions: ["perform-action", "assist", "url", "navigate", "none"],
          default_action: "more-info" as const,
        },
      },
    },
    {
      name: "",
      type: "optional_actions",
      flatten: true,
      schema: (["double_tap_action"] as const).map((action) => ({
        name: action,
        selector: {
          ui_action: {
            actions: ["more-info", "perform-action", "assist", "navigate", "url", "none"],
            default_action: "none" as const,
          },
        },
      })),
    },
  ];

  protected render() {
    if (!this.hass || !this._config) {
      return nothing;
    }

    if (this._tabs.length === 0) {
      this.addEntity();
    }

    const lang = this.hass.locale?.language;

    const schemaGeneral = this._schemaGeneral(this._config!.showCardHeader);
    const schemaDesign = this._schemaDesign(
      this.computeLabelCallback,
      this._config.cardOrientation,
      this._config.limitEntities,
      this._config.entities?.length ?? 1,
      this._config.cardOrientation == CardOrientation.VERTICAL && hasFixedGridHeight(this._config),
    );
    const layout = this._config.layout ?? [];
    const orientation = this._config.cardOrientation;
    const schemaLayout = this._schemaLayout(this.computeLabelCallback, layout, orientation);
    const layoutData = {
      ...this._config,
      cellWidths: Object.fromEntries(layout.map((cell) => [cell, this._config!.cellWidths?.[cell] ?? ""])),
    };
    const schemaAnimation = this._schemaAnimation(this.computeLabelCallback);
    const schemaInteractions = this._schemaInteractions();

    return html`
      <ha-form
        .schema="${schemaGeneral}"
        .data="${this._config}"
        .hass="${this.hass}"
        .computeLabel=${this.computeLabelCallback}
        .computeHelper=${this.computeHelperCallback}
        @value-changed=${this.configChanged}>
      </ha-form>

      <ha-expansion-panel outlined>
        <ha-svg-icon slot="leading-icon" .path=${mdiPalette}></ha-svg-icon>
        <span slot="header">${localize("card.editor.design-expandable", lang)}</span>
        <div style="padding: 16px 0px;">
          <ha-form
            .schema="${schemaDesign}"
            .data="${{ ...this._config, showMapPopup: isMapPopupEnabled(this._config) }}"
            .hass="${this.hass}"
            .computeLabel=${this.computeLabelCallback}
            .computeHelper=${this.computeHelperCallback}
            @value-changed=${this.configChanged}></ha-form>
        </div>
      </ha-expansion-panel>

      <ha-expansion-panel outlined>
        <ha-svg-icon slot="leading-icon" .path=${mdiTableRow}></ha-svg-icon>
        <span slot="header">${localize("card.editor.layout-expandable", lang)}</span>
        <div style="padding: 16px 0px;">
          <ha-form
            .schema="${schemaLayout}"
            .data="${layoutData}"
            .hass="${this.hass}"
            .computeLabel=${this.computeLabelLayoutCallback}
            .computeHelper=${this.computeHelperCallback}
            @value-changed=${this.configChanged}></ha-form>
          ${layout.length > 0
            ? html`<p class="secondary" style="margin: 0 16px 8px; font-size: 12px; color: var(--secondary-text-color);">
                ${localize("card.editor.help.cellWidths", lang)}
              </p>`
            : nothing}
        </div>
        ${this._config?.cardOrientation == CardOrientation.HORIZONTAL
          ? html`<div class="error">
              <ha-icon icon="mdi:alert"></ha-icon>
              <div>
                ${localize("card.editor.layoutWarning", lang)}:
                <ul>
                  <li><span>${localize("card.editor.layout-cells.planned-time", lang)}</span></li>
                  <li><span>${localize("card.editor.layout-cells.estimated-time", lang)}</span></li>
                  <li><span>${localize("card.editor.layout-cells.delay", lang)}</span></li>
                </ul>
              </div>
            </div>`
          : nothing}
      </ha-expansion-panel>

      <ha-expansion-panel outlined>
        <ha-svg-icon slot="leading-icon" .path=${mdiAnimation}></ha-svg-icon>
        <span slot="header">${localize("card.editor.animation-expandable", lang)}</span>
        <div style="padding: 16px 0px;">
          <ha-form
            .schema="${schemaAnimation}"
            .data="${this._config}"
            .hass="${this.hass}"
            .computeLabel=${this.computeLabelCallback}
            .computeHelper=${this.computeHelperCallback}
            @value-changed=${this.configChanged}></ha-form>
          <div style="padding:0px 10px;">
            <h4>${localize("card.editor.animationPreview", lang)}</h4>
            ${this._renderAnimatePreview()}
          </div>
        </div>
      </ha-expansion-panel>

      <ha-expansion-panel outlined>
        <ha-svg-icon slot="leading-icon" .path=${mdiGestureTap}></ha-svg-icon>
        <span slot="header">${localize("card.editor.interactions-expandable", lang)}</span>
        <div style="padding: 16px 0px;">
          <ha-form
            .schema="${schemaInteractions}"
            .data="${this._config}"
            .hass="${this.hass}"
            .computeLabel=${this.computeLabelCallback}
            .computeHelper=${this.computeHelperCallback}
            @value-changed=${this.configChanged}></ha-form>
        </div>
      </ha-expansion-panel>

      <ha-expansion-panel outlined>
        <ha-svg-icon slot="leading-icon" .path=${mdiFormatListBulleted}></ha-svg-icon>
        <span slot="header">${localize("card.editor.entities-expandable", lang)}</span>
        <div class="card-config">
          <div class="toolbar">
            <ha-tab-group @wa-tab-show=${this.handleTabChanged}>
              ${this._tabs.map(
                (tab) => html` <ha-tab-group-tab slot="nav" .panel=${tab.index} .active=${this._currTab === tab.index.toString()}> ${tab.index} </ha-tab-group-tab> `,
              )}
            </ha-tab-group>
            <ha-icon-button .path=${mdiPlus} .label=${localize("card.editor.addEntity", lang)} @click=${this.addEntity}></ha-icon-button>
          </div>
          <departures-entity-editor .hass=${this.hass} .data=${this.getTabData()} @onDelete=${this.removeEntity} @onChange=${this.updateEntity}></departures-entity-editor>
        </div>
      </ha-expansion-panel>
    `;
  }

  /**
   * Retrieves the data for the currently selected tab.
   *
   * Converts the current tab identifier (`_currTab`) to a zero-based index,
   * then returns the corresponding tab data from the `_tabs` array if the index is valid.
   *
   * @returns The `EntityTab` data for the selected tab, or `undefined` if the index is out of bounds.
   */
  private getTabData(): EntityTab {
    const index = parseInt(this._currTab) - 1;

    if (index >= 0 && index < this._tabs.length) {
      return this._tabs[index];
    }

    throw Error(`Wrong entity tab index detected: ${index}. Tabs length: ${this._tabs.length}`);
  }

  private computeLabelCallback = (schema: any) => localize(`card.editor.${schema.name}`, this.hass.locale?.language);

  private computeLabelLayoutCallback = (schema: any) => {
    const lang = this.hass.locale?.language;
    const cellLabel = localize(`card.editor.layout-cells.${schema.name}`, lang);
    if (cellLabel !== `card.editor.layout-cells.${schema.name}`) return cellLabel;
    return localize(`card.editor.${schema.name}`, lang);
  };

  private computeHelperCallback(schema: any) {
    const key = schema.helperKey ?? schema.name;
    let help_text = localize(`card.editor.help.${key}`, this.hass.locale?.language);

    return !help_text.endsWith(key) ? help_text : undefined;
  }

  private addEntity() {
    if (!this._config) {
      return;
    }

    let newTab = new EntityTab(this._tabs.length + 1, undefined);

    this._tabs = [...this._tabs, newTab];
    this._currTab = `${this._tabs.length}`;

    this.updateEntitiesConfig();
  }

  private removeEntity(ev: Event) {
    if (!this._config) {
      return;
    }

    const index = parseInt(this._currTab) - 1;

    this._tabs.splice(index, 1);
    this.updateEntitiesConfig();

    this._currTab = Math.max(1, index).toString();
  }

  private updateEntity(event: CustomEvent) {
    event.stopPropagation();

    let tab = this.getTabData();

    if (!tab) {
      console.warn("No tab found for config change", this._tabs, this._currTab);
      return;
    }

    tab.config = event.detail;

    this.updateEntitiesConfig();
  }

  private updateEntitiesConfig() {
    const config = { ...this._config };

    config.entities = this._tabs.map((tab) => tab.config);

    fireEvent(this, "config-changed", { config: config });
  }

  private handleTabChanged(event: CustomEvent) {
    const newTab = event.detail.name.toString();

    if (newTab === this._currTab) {
      return;
    }

    this._currTab = newTab;
  }

  private configChanged(event: CustomEvent) {
    event.stopPropagation();

    if (!this._config || !this.hass) {
      return;
    }

    const newConfig = { ...(event.detail.value as Config) } as Config;

    if (newConfig.cellWidths) {
      const cleaned = Object.fromEntries(Object.entries(newConfig.cellWidths).filter(([, v]) => v !== ""));
      newConfig.cellWidths = Object.keys(cleaned).length > 0 ? cleaned : undefined;
    }

    if (this._config?.departureAnimation != newConfig.departureAnimation) {
      this._cancelPreviewAnimations();
    }
    if (newConfig.limitEntities == false) {
      if (newConfig.entitiesToShow) {
        newConfig.entitiesToShow = newConfig.entities?.length;
      }
    }

    console.debug("configChanged", newConfig);

    fireEvent(this, "config-changed", { config: newConfig });
  }

  private _renderAnimatePreview() {
    const lang = this.hass?.locale?.language;
    const theme = this._config?.theme ?? CardTheme.BASIC;
    const animation = this._config?.departureAnimation ?? "none";
    const animateLine = this._config?.animateLine ?? false;
    const icon = !this._config?.departureIcon || this._config?.departureIcon === "" || this._config?.departureIcon == undefined ? "mdi:bus" : this._config?.departureIcon;

    const elLine = this.shadowRoot?.querySelector(".departure-line");
    const elTime = this.shadowRoot?.querySelector(".cell-time-diff");

    let preset: AnimatePreset | undefined = undefined;

    if (animation != "none" && animation in animatePresets) {
      preset = animatePresets[animation];
    }

    if (preset) {
      const customDuration = this._config?.departureAnimationDuration ?? 0;
      const duration = customDuration != 0 ? customDuration : preset.options?.duration;
      const options = { ...preset.options, duration: duration };

      if (animateLine) {
        elLine?.animate(preset.keyframes, options);
        elTime?.getAnimations().forEach((animation) => {
          animation.cancel();
        });
      } else {
        elTime?.animate(preset.keyframes, options);
        elLine?.getAnimations().forEach((animation) => {
          animation.cancel();
        });
      }
    }

    return html`
      <div class="content">
        <div class="splide-root" id="content-background" theme=${theme}>
          <div class="departure-line arriving delayed" theme=${theme} style="grid-template-columns:50px 1fr 70px 30px; margin-bottom:10px;">
            <div class="cell-line">U1</div>
            <div class="cell-destination">${localize("card.editor.previewAirport", lang)}</div>
            <div>
              <div class="cell-time-diff"><ha-icon icon=${icon}></ha-icon></div>
            </div>
            <div><div class="cell-delay delayed" theme=${theme}>+2</div></div>
          </div>
          <div class="departure-line" theme=${theme} style="grid-template-columns:50px 1fr 70px 30px;">
            <div class="cell-line">54</div>
            <div class="cell-destination">${localize("card.editor.previewCenter", lang)}</div>
            <div class="cell-time-diff">11:23</div>
            <div class="cell-delay" theme=${theme}></div>
          </div>
        </div>
      </div>
    `;
  }

  private _cancelPreviewAnimations() {
    const elLine = this.shadowRoot?.querySelector(".departure-line");
    const elTime = this.shadowRoot?.querySelector(".cell-time-diff");

    elTime?.getAnimations().forEach((animation) => {
      animation.cancel();
    });
    elLine?.getAnimations().forEach((animation) => {
      animation.cancel();
    });
  }
}
