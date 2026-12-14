# Changelog

## [0.4.0](https://github.com/diegorafaelgraf/finanzas-personales/compare/v0.3.2...v0.4.0) (2026-12-14)


### Features

* **quotes:** allow editing current-day rates ([c7480e5](https://github.com/diegorafaelgraf/finanzas-personales/commit/c7480e5313bc7e215b3b32413afc3755c3b2bb0b))
* **reports:** add monthly balance evolution report ([579eafb](https://github.com/diegorafaelgraf/finanzas-personales/commit/579eafbbdfd8d7a2bffe699ed6d9054b33792db3))


### Bug Fixes

* **navigation:** style sidebar scrollbar ([6839285](https://github.com/diegorafaelgraf/finanzas-personales/commit/6839285612d8c3be28d558774c29547b44ccddc9))

## [0.3.2](https://github.com/diegorafaelgraf/finanzas-personales/compare/v0.3.1...v0.3.2) (2026-12-11)


### Bug Fixes

* **CI:** :sparkles: add package-lock.json updated ([648d8d6](https://github.com/diegorafaelgraf/finanzas-personales/commit/648d8d6ef2e9a618e188deceee971f21e0055a08))

## [0.3.1](https://github.com/diegorafaelgraf/finanzas-personales/compare/v0.3.0...v0.3.1) (2026-12-11)


### Bug Fixes

* **CI:** :bug: fix invalid package name ([9e7f0e8](https://github.com/diegorafaelgraf/finanzas-personales/commit/9e7f0e89837334ed030caf3ebd49c4402a39cf6d))

## [0.3.0](https://github.com/diegorafaelgraf/finanzas-personales/compare/v0.2.1...v0.3.0) (2026-12-11)


### Features

* **Frontend and Backend:** :sparkles: show suggestions in incomes ([0476e28](https://github.com/diegorafaelgraf/finanzas-personales/commit/0476e28c40b3ea7469e1c69c33bd5b3f6f338965))
* **Frontend and Backend:** :sparkles: show suggestions in the description of an expense ([22fe671](https://github.com/diegorafaelgraf/finanzas-personales/commit/22fe671ac3bd6b7cebea2475a9b378c590309039))
* **Frontend:** :sparkles: add banner to identify develop environment ([cc2c736](https://github.com/diegorafaelgraf/finanzas-personales/commit/cc2c7361ca2483d8954d1c0279c1be4fa8b80e98))
* **Frontend:** :sparkles: change application name ([785287e](https://github.com/diegorafaelgraf/finanzas-personales/commit/785287e041d1e412c9983fb7b2e87b6991387dcc))
* **Frontend:** :sparkles: implements adjustment option ([6d72ce4](https://github.com/diegorafaelgraf/finanzas-personales/commit/6d72ce4bb8df47560f44ccfd8965a4a266ac0269))


### Bug Fixes

* **Develop Environment:** :bug: rebuild sqlite3 and wait until backend started ([9d370c1](https://github.com/diegorafaelgraf/finanzas-personales/commit/9d370c1efa700132ee3640fa7b12a1879ca1091b))

## [0.2.1](https://github.com/diegorafaelgraf/finanzas-personales/compare/v0.2.0...v0.2.1) (2026-12-04)


### Bug Fixes

* **CI:** :bug: fix ci prisma client build ([cbf3fcf](https://github.com/diegorafaelgraf/finanzas-personales/commit/cbf3fcf62cbe77db191b59e88d8993b44cb88aae))

## [0.2.0](https://github.com/diegorafaelgraf/finanzas-personales/compare/v0.1.0...v0.2.0) (2026-12-04)


### Features

* add frontend and backend applications ([c17d8a8](https://github.com/diegorafaelgraf/finanzas-personales/commit/c17d8a8eb7ac48ad5d78f7b313ea841077db7fe4))
* **Backend:** :sparkles: add account holder service ([4dffa99](https://github.com/diegorafaelgraf/finanzas-personales/commit/4dffa9946fd906263f067ceb6247c53ee7c8877a))
* **Backend:** :sparkles: add create accountHolder service ([7e464d3](https://github.com/diegorafaelgraf/finanzas-personales/commit/7e464d399b40747921dbfd39812c3a69c8f5cdb4))
* **Backend:** :sparkles: add delete accountHolder service ([1850a5c](https://github.com/diegorafaelgraf/finanzas-personales/commit/1850a5c977dc7cf1f66333f77a3f6d9c24bc9050))
* **Backend:** :sparkles: add isActive field to financial account entity ([e109c98](https://github.com/diegorafaelgraf/finanzas-personales/commit/e109c980b4530153bcd56b7c91045eeaa8971d01))
* **Backend:** :sparkles: add modules ([0a4a30c](https://github.com/diegorafaelgraf/finanzas-personales/commit/0a4a30c3b000251ba200ef29179fcdf7778e697a))
* **Backend:** :sparkles: add new models to app ([0943b05](https://github.com/diegorafaelgraf/finanzas-personales/commit/0943b05470c94d9b1cd6debdd42468c1b6439ede))
* **Backend:** :sparkles: blue dollar rate services implementation ([29b5edf](https://github.com/diegorafaelgraf/finanzas-personales/commit/29b5edf047402d2a6dedfc82fe1aa79b7755c4a2))
* **Backend:** :sparkles: category services implementation ([f1c52af](https://github.com/diegorafaelgraf/finanzas-personales/commit/f1c52afc84fb89efca9e1725c07f1c8d4b50b85a))
* **Backend:** :sparkles: convert name in account holder schema to unique ([c7caf88](https://github.com/diegorafaelgraf/finanzas-personales/commit/c7caf889f6596a6b52454ba326c6ab3dccfb1dad))
* **Backend:** :sparkles: create prisma schema ([b190e3e](https://github.com/diegorafaelgraf/finanzas-personales/commit/b190e3ed6d6da4950260d1f28b5ff4985d4d0995))
* **Backend:** :sparkles: currency services implementation ([cdf2f77](https://github.com/diegorafaelgraf/finanzas-personales/commit/cdf2f770e260d31d9690719f08e9006c2c7f84f6))
* **Backend:** :sparkles: dollar currency quote services implementation ([2a1b0d6](https://github.com/diegorafaelgraf/finanzas-personales/commit/2a1b0d6d48b25add2d7d8901dac9190e97c34a54))
* **Backend:** :sparkles: dtos implementation ([946d2b4](https://github.com/diegorafaelgraf/finanzas-personales/commit/946d2b41b708850e6aeb4887225c2daacd2cfb56))
* **Backend:** :sparkles: financial account services implementation ([e5b686f](https://github.com/diegorafaelgraf/finanzas-personales/commit/e5b686fabca45d3da531df67c29b4f0f5a1391c7))
* **Backend:** :sparkles: get movements by financial account ([1e0c91b](https://github.com/diegorafaelgraf/finanzas-personales/commit/1e0c91beb899a699f983102fdcbf3611120624c4))
* **Backend:** :sparkles: implement a prisma exception global filter ([f36d8c6](https://github.com/diegorafaelgraf/finanzas-personales/commit/f36d8c62892bdfe2f121fbfd57c73a826876452c))
* **Backend:** :sparkles: implement account holder update ([b6c641f](https://github.com/diegorafaelgraf/finanzas-personales/commit/b6c641f30ecfebee42c59352ea706875f38bc3ec))
* **Backend:** :sparkles: implement account type update ([7bf99ab](https://github.com/diegorafaelgraf/finanzas-personales/commit/7bf99ab402593b19fb5ed3dd77b0e8de8199bcc4))
* **Backend:** :sparkles: implement financial account type services ([0d7938c](https://github.com/diegorafaelgraf/finanzas-personales/commit/0d7938cd462f8ffa98d6291b87b87b14f6f8c55e))
* **Backend:** :sparkles: implement getById services in account holder ([0cb629e](https://github.com/diegorafaelgraf/finanzas-personales/commit/0cb629edfc185dad33bd4d1e152af14d645c0764))
* **Backend:** :sparkles: implement new models ([efc4233](https://github.com/diegorafaelgraf/finanzas-personales/commit/efc42331bf28b5c5704fb6744dc7929b06489398))
* **Backend:** :sparkles: implement quantity of movements in account holder find all service ([e3c6e6d](https://github.com/diegorafaelgraf/finanzas-personales/commit/e3c6e6d366f900b430bcd2a99af87d09072e06a3))
* **Backend:** :sparkles: implement update category ([1d2f93a](https://github.com/diegorafaelgraf/finanzas-personales/commit/1d2f93abf0c92b80aaa88acd678f2890c06159e5))
* **Backend:** :sparkles: implement update currency service ([a13522d](https://github.com/diegorafaelgraf/finanzas-personales/commit/a13522da6a7f4a316c9447cb63ef1b1099a6c82d))
* **Backend:** :sparkles: implement update financial account and get balances services ([938242e](https://github.com/diegorafaelgraf/finanzas-personales/commit/938242eb26b89321d5ff27a32c2f9bbacb7c88a4))
* **Backend:** :sparkles: implements unique code, name and symbol in currency ([5361bf0](https://github.com/diegorafaelgraf/finanzas-personales/commit/5361bf037c974fc53d5af7f5c716bea9fd371348))
* **Backend:** :sparkles: make currency type name unique ([df58d96](https://github.com/diegorafaelgraf/finanzas-personales/commit/df58d967a89244a549cb5d22b1551efc237f860f))
* **Backend:** :sparkles: movement service implementation ([fddc663](https://github.com/diegorafaelgraf/finanzas-personales/commit/fddc6637b1b2d0c6828993d166d9d0b2c005133f))
* **Backend:** :sparkles: movement type services implementation ([1bd40d0](https://github.com/diegorafaelgraf/finanzas-personales/commit/1bd40d0b5df984829908769382a42448f4f94ba9))
* **Backend:** :sparkles: new movement type ([e6f6ce9](https://github.com/diegorafaelgraf/finanzas-personales/commit/e6f6ce9d8f8e2d5912bfd222405a7d9ec4605f10))
* **Backend:** :sparkles: unique name in financialAccountType ([e86c561](https://github.com/diegorafaelgraf/finanzas-personales/commit/e86c5615f8b6f526378a2288750ac79558da821e))
* **Backend:** :zap: add prisma services ([5581013](https://github.com/diegorafaelgraf/finanzas-personales/commit/55810132d54dc2d1ca0b327228d33d795b7a6638))
* **backend:** add currency type services ([32ba05b](https://github.com/diegorafaelgraf/finanzas-personales/commit/32ba05b2d9fa44a3e132c993edde9c00c452a507))
* **Desktop:** :sparkles: package AppImage and automate releases ([512242f](https://github.com/diegorafaelgraf/finanzas-personales/commit/512242f6554a40ea9c0bcc859ff0228c2093cc36))
* **Desktop:** :sparkles: package AppImage and automate releases ([804c072](https://github.com/diegorafaelgraf/finanzas-personales/commit/804c0726c6cc78cd5821c3b2adaaeeb804db4c6f))
* **Fullstack:** :sparkles: complete personal finance MVP ([9d3fb15](https://github.com/diegorafaelgraf/finanzas-personales/commit/9d3fb15042d8b66d6a925a7687a4c388fb8b6ddc))
