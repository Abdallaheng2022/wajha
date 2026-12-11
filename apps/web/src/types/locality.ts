export type Locality = {
  id: number;
  name: string;
  name_ar: string | null;
  kind: "county" | "locality" | "macrohood" | "neighborhood" | "microhood";
  district: string | null;
  lat: number;
  lng: number;
};
