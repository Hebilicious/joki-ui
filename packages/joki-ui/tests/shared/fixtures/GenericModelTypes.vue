<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiCalendar,
  JokiDatePicker,
  JokiListbox,
  JokiListboxOption,
  JokiSlider,
  JokiSliderRange,
  JokiSliderThumb,
  JokiSliderTrack,
  JokiTree,
  type ISODate,
  type TreeItemData,
} from "../../../src/index.js";

interface FileNode extends TreeItemData {
  readonly icon: string;
  readonly children?: readonly FileNode[];
}

const files: readonly FileNode[] = [
  { value: "src", label: "src", icon: "folder", children: [{ value: "index", label: "index.ts", icon: "file" }] },
];

const singleDate = shallowRef<ISODate | null>(null);
const rangeDate = shallowRef<[ISODate, ISODate] | null>(null);
const multipleDates = shallowRef<ISODate[]>([]);

const pickerSingle = shallowRef<ISODate | null>(null);
const pickerRange = shallowRef<[ISODate, ISODate] | null>(null);

const treeSingle = shallowRef<string | null>(null);
const treeMultiple = shallowRef<string[]>([]);

const listboxSingle = shallowRef<string | null>(null);
const listboxMultiple = shallowRef<string[]>([]);

const sliderScalar = shallowRef<number>(50);
const sliderRange = shallowRef<number[]>([20, 80]);

function acceptSingleDate(_value: ISODate | null): void {}
function acceptRangeDate(_value: [ISODate, ISODate] | null): void {}
function acceptMultipleDates(_value: ISODate[]): void {}
function acceptSingleString(_value: string | null): void {}
function acceptMultipleStrings(_value: string[]): void {}
function acceptNumber(_value: number): void {}
function acceptNumbers(_value: number[]): void {}
function acceptIcon(_icon: string): void {}
</script>

<template>
  <div>
    <JokiCalendar v-model="singleDate" @value-change="(v) => acceptSingleDate(v)" />
    <JokiCalendar mode="range" v-model="rangeDate" @value-change="(v) => acceptRangeDate(v)" />
    <JokiCalendar mode="multiple" v-model="multipleDates" @value-change="(v) => acceptMultipleDates(v)" />

    <JokiDatePicker v-model="pickerSingle" @value-change="(v) => acceptSingleDate(v)" />
    <JokiDatePicker mode="range" v-model="pickerRange" @value-change="(v) => acceptRangeDate(v)" />

    <JokiTree v-model="treeSingle" :items="files" @update:model-value="(v) => acceptSingleString(v)">
      <template #default="{ item }">
        <span>{{ acceptIcon(item.icon) }}{{ item.icon }}:{{ item.label }}</span>
      </template>
    </JokiTree>
    <JokiTree v-model="treeMultiple" :items="files" multiple @update:model-value="(v) => acceptMultipleStrings(v)" />

    <JokiListbox v-model="listboxSingle" aria-label="Single" @value-change="(v) => acceptSingleString(v)">
      <JokiListboxOption value="a">A</JokiListboxOption>
    </JokiListbox>
    <JokiListbox v-model="listboxMultiple" multiple aria-label="Multiple" @value-change="(v) => acceptMultipleStrings(v)">
      <JokiListboxOption value="a">A</JokiListboxOption>
    </JokiListbox>

    <JokiSlider v-model="sliderScalar" @value-change="(v) => acceptNumber(v)" @value-commit="(v) => acceptNumber(v)">
      <JokiSliderTrack><JokiSliderRange /></JokiSliderTrack>
      <JokiSliderThumb aria-label="Volume" />
    </JokiSlider>
    <JokiSlider v-model="sliderRange" @value-change="(v) => acceptNumbers(v)" @value-commit="(v) => acceptNumbers(v)">
      <JokiSliderTrack><JokiSliderRange /></JokiSliderTrack>
      <JokiSliderThumb :index="0" aria-label="Min" />
      <JokiSliderThumb :index="1" aria-label="Max" />
    </JokiSlider>
  </div>
</template>
