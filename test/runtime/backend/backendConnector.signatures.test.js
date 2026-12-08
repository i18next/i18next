import { describe, it, expect, beforeEach, vitest } from 'vitest';
import BackendConnector from '../../../src/BackendConnector.js';
import Interpolator from '../../../src/Interpolator.js';
import ResourceStore from '../../../src/ResourceStore.js';
import BackendMock from './backendMock.js';
import BackendMockPromise from './backendMockPromise.js';
import BackendMockSync from './backendMockSync.js';

describe('BackendConnector with different signatures', () => {
  describe('BackendConnector with callback signature', () => {
    let connector;

    beforeEach(() => {
      connector = new BackendConnector(
        new BackendMock(),
        new ResourceStore(),
        {
          interpolator: new Interpolator(),
        },
        {},
      );
    });

    describe('#load', () => {
      it('should work as usual', () => {
        expect.assertions(2);

        connector.load(['en'], ['normal'], (err) => {
          expect(err).toEqual(undefined);
          expect(connector.store.getResourceBundle('en', 'normal')).toEqual({
            status: 'ok',
            language: 'en',
            namespace: 'normal',
          });
        });
      });

      it('should read every namespace when a loaded listener throws on a synchronous callback', () => {
        let thrown = false;
        connector.on('loaded', () => {
          if (thrown) return;
          thrown = true;
          throw new Error('listener bug');
        });
        const callback = vitest.fn();

        expect(() => connector.load(['en'], ['normal', 'ns2', 'ns3'], callback)).toThrow(
          'listener bug',
        );

        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith();
        expect(connector.state).toEqual({ 'en|normal': 2, 'en|ns2': 2, 'en|ns3': 2 });
      });
    });

    describe('#saveMissing', () => {
      it('should work as usual', () => {
        expect.assertions(2);

        connector.saveMissing(
          ['en'],
          'normal',
          'missing.key',
          'some fallback',
          false,
          { tDescription: 'some descr' },
          (err) => {
            expect(err).to.be.oneOf([null, undefined]);
            expect(connector.backend.created).toEqual({
              en: {
                normal: {
                  'missing.key': {
                    fallbackValue: 'some fallback',
                    options: {
                      tDescription: 'some descr',
                      isUpdate: false,
                    },
                  },
                },
              },
            });
          },
        );
      });
    });
  });

  describe('BackendConnector with promise signature', () => {
    /** @type {BackendConnector} */
    let connector;

    beforeEach(() => {
      connector = new BackendConnector(
        new BackendMockPromise(),
        new ResourceStore(),
        {
          interpolator: new Interpolator(),
        },
        {},
      );
    });

    describe('#load', () => {
      it('should work as usual', async () => {
        const callback = vitest.fn();

        connector.load(['en'], ['namespace2'], callback);

        await vitest.waitFor(() => expect(callback).toHaveBeenCalled());

        expect(callback).toHaveBeenCalledWith();
        expect(connector.store.getResourceBundle('en', 'namespace2')).toEqual({
          status: 'ok',
          language: 'en',
          namespace: 'namespace2',
        });
      });

      it('should resolve the read once when the callback throws', async () => {
        const listeners = process.listeners('unhandledRejection');
        process.removeAllListeners('unhandledRejection');
        const callback = vitest.fn(() => {
          throw new Error('boom');
        });
        let unhandled;
        try {
          const rejection = new Promise((resolve) => process.once('unhandledRejection', resolve));
          connector.load(['en'], ['namespace2'], callback);
          unhandled = await Promise.race([
            rejection,
            new Promise((resolve) => setTimeout(resolve, 100)),
          ]);
        } finally {
          listeners.forEach((l) => process.on('unhandledRejection', l));
        }

        expect(callback).toHaveBeenCalledTimes(1);
        expect(connector.readingCalls).toBe(0);
        expect(connector.state['en|namespace2']).toBe(2);
        expect(unhandled?.message).toBe('boom');
      });
    });

    describe('#saveMissing', () => {
      it('should work as usual', async () => {
        const callback = vitest.fn();

        connector.saveMissing(
          ['en'],
          'namespace2',
          'missing.key',
          'some fallback',
          false,
          { tDescription: 'some descr' },
          callback,
        );

        await vitest.waitFor(() => expect(callback).toHaveBeenCalled());

        expect(callback).toHaveBeenCalledWith(null, undefined);
        expect(connector.backend.created).toEqual({
          en: {
            namespace2: {
              'missing.key': {
                fallbackValue: 'some fallback',
                options: {
                  tDescription: 'some descr',
                  isUpdate: false,
                },
              },
            },
          },
        });
      });
    });
  });

  describe('BackendConnector with sync signature', () => {
    /** @type {BackendConnector} */
    let connector;

    beforeEach(() => {
      connector = new BackendConnector(
        new BackendMockSync(),
        new ResourceStore(),
        {
          interpolator: new Interpolator(),
        },
        {},
      );
    });

    describe('#load', () => {
      it('should work as usual', async () => {
        const callback = vitest.fn();

        connector.load(['en'], ['namespace3'], callback);

        await vitest.waitFor(() => expect(callback).toHaveBeenCalled());

        expect(callback).toHaveBeenCalledWith();
        expect(connector.store.getResourceBundle('en', 'namespace3')).toEqual({
          status: 'ok',
          language: 'en',
          namespace: 'namespace3',
        });
      });

      it('should resolve the read once when the callback throws', () => {
        const callback = vitest.fn(() => {
          throw new Error('boom');
        });

        expect(() => connector.load(['en'], ['namespace3'], callback)).toThrow('boom');

        expect(callback).toHaveBeenCalledTimes(1);
        expect(connector.readingCalls).toBe(0);
        expect(connector.state['en|namespace3']).toBe(2);
      });

      it('should read every namespace when a loaded listener throws, then throw the error on', () => {
        let thrown = false;
        connector.on('loaded', () => {
          if (thrown) return;
          thrown = true;
          throw new Error('listener bug');
        });
        const callback = vitest.fn();

        expect(() => connector.load(['en'], ['ns1', 'ns2', 'ns3'], callback)).toThrow(
          'listener bug',
        );

        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith();
        expect(connector.state).toEqual({ 'en|ns1': 2, 'en|ns2': 2, 'en|ns3': 2 });
        expect(connector.store.getResourceBundle('en', 'ns3')).toEqual({
          status: 'ok',
          language: 'en',
          namespace: 'ns3',
        });
      });

      it('should pass an error thrown by read to the callback once', () => {
        const error = new Error('read failed');
        connector.backend.read = (language, namespace) => {
          throw error;
        };
        const callback = vitest.fn();

        connector.read('en', 'namespace3', 'read', 0, 350, callback);

        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith(error, undefined);
        expect(connector.readingCalls).toBe(0);
      });
    });

    describe('#saveMissing', () => {
      it('should work as usual', async () => {
        const callback = vitest.fn();

        connector.saveMissing(
          ['en'],
          'namespace3',
          'missing.key',
          'some fallback',
          false,
          { tDescription: 'some descr' },
          callback,
        );

        await vitest.waitFor(() => expect(callback).toHaveBeenCalled());

        expect(callback).toHaveBeenCalledWith(null, undefined);
        expect(connector.backend.created).toEqual({
          en: {
            namespace3: {
              'missing.key': {
                fallbackValue: 'some fallback',
                options: {
                  tDescription: 'some descr',
                  isUpdate: false,
                },
              },
            },
          },
        });
      });
    });
  });
});
