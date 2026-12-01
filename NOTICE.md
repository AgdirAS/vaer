# What the MIT license covers

The MIT license in [LICENSE](LICENSE) covers the source code in this repository (for example
everything under src/, scripts/, deploy/ and the configuration files).

It does NOT cover:

- Images and illustrations, including the landscape images
  (src/data/places/*/*.webp, public/img/og/, og.jpg, icons) and the Agdir logo.
  These are © Agdir Drift AS or their contributors, all rights reserved.
- Site texts and the legal pages (src/pages/om-oss.astro, vilkar.astro,
  personvern.astro, informasjonskapsler.astro). They describe Agdir Drift AS
  and must not be published unchanged under another name.
- The names "Været fra Agdir" and "Agdir" and the Agdir logo (trademarks of
  Agdir Drift AS).
- Third-party data and fonts, which keep their own licenses: MET Norway,
  Kartverket and Open-Meteo data (CC BY 4.0), NIBIO LMT measurements,
  NVE Varsom warnings (NLOD), NOAA SWPC Kp index (public domain), Natural Earth (public domain), AWS Terrain Tiles (SRTM, GMTED, ETOPO1;
  contains modified Copernicus data, see the Tilezen attribution), and the
  fonts under scripts/fonts/ and the @fontsource packages (SIL Open Font License).

By submitting a pull request with an image, you agree that Agdir Drift AS may
publish and use it on vaer.agdir.no without limitation (see CONTRIBUTING.md).

# Third-party code

- src/lib/sky/astro.ts adapts the sun and moon position formulas from
  SunCalc (https://github.com/mourner/suncalc):

  Copyright (c) 2014, Vladimir Agafonkin. All rights reserved.

  Redistribution and use in source and binary forms, with or without
  modification, are permitted provided that the following conditions are met:

  1. Redistributions of source code must retain the above copyright notice,
     this list of conditions and the following disclaimer.
  2. Redistributions in binary form must reproduce the above copyright notice,
     this list of conditions and the following disclaimer in the documentation
     and/or other materials provided with the distribution.

  THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
  AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
  IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
  DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
  FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
  DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
  SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
  CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
  OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
  OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

- src/lib/sky/phases.ts implements the moon phase algorithm from Jean Meeus,
  "Astronomical Algorithms" (2nd ed., chapter 49).
