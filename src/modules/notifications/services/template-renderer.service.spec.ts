import { TemplateRendererService } from './template-renderer.service';

describe('TemplateRendererService', () => {
  let service: TemplateRendererService;

  beforeEach(() => {
    service = new TemplateRendererService();
  });

  describe('renderSubject', () => {
    it('should compile and render a Handlebars subject template', () => {
      const result = service.renderSubject(
        'Order {{orderNumber}} confirmed',
        { orderNumber: 'ORD-001' },
      );

      expect(result).toBe('Order ORD-001 confirmed');
    });

    it('should handle multiple variables', () => {
      const result = service.renderSubject(
        'Hello {{firstName}} {{lastName}}, welcome!',
        { firstName: 'John', lastName: 'Doe' },
      );

      expect(result).toBe('Hello John Doe, welcome!');
    });

    it('should render empty string for missing variables', () => {
      const result = service.renderSubject(
        'Hello {{name}}',
        {},
      );

      expect(result).toBe('Hello ');
    });
  });

  describe('render', () => {
    it('should throw for unknown template slug', () => {
      expect(() => service.render('non-existent-template', {})).toThrow(
        'Template not found: non-existent-template',
      );
    });
  });
});
