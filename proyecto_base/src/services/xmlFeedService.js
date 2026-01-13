const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');

class XMLFeedService {
  constructor() {
    this.feedUrl = 'https://9fa851bd-590e-421b-8593-b5c6383048a6.residenda.com/feed.xml';
    this.outputPath = path.join(__dirname, '../../data/propiedades.json');
  }

  /**
   * Extrae el contenido de un tag CDATA
   */
  extractCDATA(text) {
    if (!text) return '';
    const cdataMatch = text.match(/<!\[CDATA\[(.*?)\]\]>/s);
    return cdataMatch ? cdataMatch[1].trim() : text.trim();
  }

  /**
   * Extrae el valor de un tag XML simple
   */
  extractTagValue(xml, tagName) {
    const regex = new RegExp(`<${tagName}>(.*?)<\/${tagName}>`, 's');
    const match = xml.match(regex);
    return match ? this.extractCDATA(match[1]) : null;
  }

  /**
   * Extrae valor de un tag con sub-tag <value>
   */
  extractValueTag(xml, tagName) {
    const regex = new RegExp(`<${tagName}>\\s*<value>(.*?)<\\/value>`, 's');
    const match = xml.match(regex);
    return match ? match[1].trim() : null;
  }

  /**
   * Limpia el HTML de las descripciones
   */
  cleanHTML(html) {
    if (!html) return '';
    return html
      .replace(/<[^>]+>/g, ' ') // Elimina tags HTML
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ') // Normaliza espacios
      .trim();
  }

  /**
   * Parsea una propiedad individual del XML
   */
  parseProperty(propertyXml) {
    try {
      const property = {
        id: this.extractTagValue(propertyXml, 'id'),
        titulo: this.extractTagValue(propertyXml, 'title'),
        intro: this.cleanHTML(this.extractTagValue(propertyXml, 'intro')),
        descripcion: this.cleanHTML(this.extractTagValue(propertyXml, 'description')),
        precio: this.extractTagValue(propertyXml, 'price'),
        precio_usd: this.extractTagValue(propertyXml, 'precio_usd'),
        moneda: this.extractTagValue(propertyXml, 'currency'),
        pais: this.extractTagValue(propertyXml, 'country'),
        region: this.extractTagValue(propertyXml, 'region'),
        ciudad: this.extractTagValue(propertyXml, 'city'),
        direccion: this.extractTagValue(propertyXml, 'address'),
        tipo_propiedad: this.extractTagValue(propertyXml, 'property_type'),
        condicion: this.extractTagValue(propertyXml, 'property_condition'),
        habitaciones: this.extractTagValue(propertyXml, 'number_of_rooms'),
        banos: this.extractTagValue(propertyXml, 'number_of_bathrooms'),
        parqueos: this.extractTagValue(propertyXml, 'number_of_parkings'),
        pisos: this.extractTagValue(propertyXml, 'number_of_floors'),
        area_construccion: this.extractValueTag(propertyXml, 'area_surface'),
        area_terreno: this.extractValueTag(propertyXml, 'property_surface'),
        frente: this.extractValueTag(propertyXml, 'street_facade_width'),
        fondo: this.extractValueTag(propertyXml, 'medida_de_fondo'),
        mantenimiento: this.extractTagValue(propertyXml, 'precio_de_mantenimiento'),
        asesor: this.extractTagValue(propertyXml, 'nombre_de_asesor_responsable'),
      };

      // Extraer coordenadas
      const latMatch = propertyXml.match(/<latitude>(.*?)<\/latitude>/);
      const lonMatch = propertyXml.match(/<longitude>(.*?)<\/longitude>/);
      if (latMatch && lonMatch && latMatch[1] && lonMatch[1]) {
        property.latitud = latMatch[1].trim();
        property.longitud = lonMatch[1].trim();
      }

      return property;
    } catch (error) {
      console.error('Error parseando propiedad:', error);
      return null;
    }
  }

  /**
   * Descarga y parsea el feed XML
   */
  async fetchAndParse() {
    try {
      console.log('Descargando feed XML...');
      const response = await axios.get(this.feedUrl, {
        timeout: 30000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      const xmlData = response.data;
      console.log('Feed descargado exitosamente');

      // Extraer todas las propiedades
      const propertyRegex = /<property>(.*?)<\/property>/gs;
      const matches = [...xmlData.matchAll(propertyRegex)];

      console.log(`Encontradas ${matches.length} propiedades`);

      const properties = matches
        .map(match => this.parseProperty(match[0]))
        .filter(prop => prop !== null);

      console.log(`Parseadas ${properties.length} propiedades exitosamente`);

      return properties;
    } catch (error) {
      console.error('Error descargando o parseando el feed:', error.message);
      throw error;
    }
  }

  /**
   * Genera un archivo de texto estructurado para el vector store
   */
  generateStructuredText(properties) {
    let text = '# CATÁLOGO DE PROPIEDADES DISPONIBLES\n\n';
    text += `Última actualización: ${new Date().toLocaleString('es-GT', { timeZone: 'America/Guatemala' })}\n`;
    text += `Total de propiedades: ${properties.length}\n\n`;
    text += '---\n\n';

    properties.forEach((prop, index) => {
      text += `## PROPIEDAD ${index + 1}\n\n`;
      text += `**ID:** ${prop.id || 'N/A'}\n`;
      text += `**Título:** ${prop.titulo || 'N/A'}\n\n`;
      
      if (prop.intro) {
        text += `**Introducción:**\n${prop.intro}\n\n`;
      }
      
      if (prop.descripcion) {
        text += `**Descripción:**\n${prop.descripcion}\n\n`;
      }

      text += `### Información de Precio\n`;
      text += `- Precio: ${prop.moneda} ${prop.precio || 'N/A'}\n`;
      if (prop.precio_usd) {
        text += `- Precio USD: $${prop.precio_usd}\n`;
      }
      if (prop.mantenimiento) {
        text += `- Mantenimiento: ${prop.moneda} ${prop.mantenimiento}\n`;
      }

      text += `\n### Ubicación\n`;
      text += `- País: ${prop.pais || 'N/A'}\n`;
      text += `- Región: ${prop.region || 'N/A'}\n`;
      text += `- Ciudad: ${prop.ciudad || 'N/A'}\n`;
      if (prop.direccion) {
        text += `- Dirección: ${prop.direccion}\n`;
      }
      if (prop.latitud && prop.longitud) {
        text += `- Coordenadas: ${prop.latitud}, ${prop.longitud}\n`;
      }

      text += `\n### Características\n`;
      text += `- Tipo: ${prop.tipo_propiedad || 'N/A'}\n`;
      text += `- Condición: ${prop.condicion || 'N/A'}\n`;
      if (prop.habitaciones) text += `- Habitaciones: ${prop.habitaciones}\n`;
      if (prop.banos) text += `- Baños: ${prop.banos}\n`;
      if (prop.parqueos) text += `- Parqueos: ${prop.parqueos}\n`;
      if (prop.pisos) text += `- Pisos: ${prop.pisos}\n`;
      if (prop.area_construccion) text += `- Área de construcción: ${prop.area_construccion} m²\n`;
      if (prop.area_terreno) text += `- Área de terreno: ${prop.area_terreno} m²\n`;
      if (prop.frente) text += `- Frente: ${prop.frente} m\n`;
      if (prop.fondo) text += `- Fondo: ${prop.fondo} m\n`;

      if (prop.asesor) {
        text += `\n### Contacto\n`;
        text += `- Asesor responsable: ${prop.asesor}\n`;
      }

      text += '\n---\n\n';
    });

    return text;
  }

  /**
   * Guarda los datos en archivos (JSON y TXT)
   */
  async saveData(properties) {
    try {
      // Crear directorio data si no existe
      const dataDir = path.join(__dirname, '../../data');
      await fs.mkdir(dataDir, { recursive: true });

      // Guardar JSON
      const jsonPath = path.join(dataDir, 'propiedades.json');
      await fs.writeFile(jsonPath, JSON.stringify(properties, null, 2), 'utf-8');
      console.log(`Archivo JSON guardado: ${jsonPath}`);

      // Guardar TXT estructurado
      const textContent = this.generateStructuredText(properties);
      const txtPath = path.join(dataDir, 'propiedades.txt');
      await fs.writeFile(txtPath, textContent, 'utf-8');
      console.log(`Archivo TXT guardado: ${txtPath}`);

      return { jsonPath, txtPath };
    } catch (error) {
      console.error('Error guardando archivos:', error);
      throw error;
    }
  }

  /**
   * Proceso completo: descarga, parsea y guarda
   */
  async processAndSave() {
    try {
      const properties = await this.fetchAndParse();
      const paths = await this.saveData(properties);
      
      return {
        success: true,
        total: properties.length,
        paths,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error en el proceso completo:', error);
      throw error;
    }
  }
}

module.exports = XMLFeedService;
